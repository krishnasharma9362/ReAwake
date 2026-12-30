package com.redevelops.rewakey

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class DeviceAdminModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private var pending: Promise? = null

  init {
    // The system dialog sends this app to the background and then back.
    // The result is reported on the first resume after the dialog, so the JS
    // side never has to poll a timer while the dialog is in front.
    reactContext.addLifecycleEventListener(object : LifecycleEventListener {
      override fun onHostResume() {
        val promise = pending ?: return
        pending = null
        val active = isAdminActive()
        emitChanged(active)
        promise.resolve(active)
      }

      override fun onHostPause() {
        // Wait for the dialog result.
      }

      override fun onHostDestroy() {
        pending?.resolve(isAdminActive())
        pending = null
      }
    })
  }

  override fun getName(): String = "DeviceAdmin"

  private fun adminComponent(): ComponentName =
    ComponentName(reactContext, DeviceAdminReceiver::class.java)

  private fun dpm(): DevicePolicyManager =
    reactContext.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

  private fun isAdminActive(): Boolean {
    return try {
      dpm().isAdminActive(adminComponent())
    } catch (e: Exception) {
      false
    }
  }

  private fun emitChanged(active: Boolean) {
    try {
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("DeviceAdminChanged", Arguments.createMap().apply {
          putBoolean("active", active)
        })
    } catch (e: Exception) {
      // JS is not attached; the next read still returns the real state.
    }
  }

  @ReactMethod
  fun isDeviceAdmin(promise: Promise) {
    try {
      promise.resolve(isAdminActive())
    } catch (e: Exception) {
      promise.reject("DEVICE_ADMIN_ERROR", e)
    }
  }

  @ReactMethod
  fun requestDeviceAdmin(promise: Promise) {
    try {
      if (isAdminActive()) {
        promise.resolve(true)
        return
      }
      val activity = reactContext.currentActivity
      val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
        putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent())
        putExtra(
          DevicePolicyManager.EXTRA_ADD_EXPLANATION,
          "ReWakey uses device admin to make uninstall harder. You can turn it off in Settings."
        )
        if (activity == null) addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      // Replace any older pending request.
      pending?.resolve(false)
      pending = promise
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        reactContext.startActivity(intent)
      }
    } catch (e: Exception) {
      pending = null
      promise.reject("DEVICE_ADMIN_ERROR", e)
    }
  }

  @ReactMethod
  fun disableDeviceAdmin(promise: Promise) {
    try {
      if (isAdminActive()) {
        dpm().removeActiveAdmin(adminComponent())
      }
      val active = isAdminActive()
      emitChanged(active)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("DEVICE_ADMIN_ERROR", e)
    }
  }

  // Required by NativeEventEmitter on the JS side.
  @ReactMethod
  fun addListener(eventName: String) {
    // No-op. Listeners are kept by React Native.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // No-op.
  }
}
