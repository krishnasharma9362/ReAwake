package com.redevelops.rewakey

import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class DeviceAdminModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "DeviceAdmin"

  private fun adminComponent(): ComponentName =
    ComponentName(reactContext, DeviceAdminReceiver::class.java)

  private fun dpm(): DevicePolicyManager =
    reactContext.getSystemService(Context.DEVICE_POLICY_SERVICE) as DevicePolicyManager

  @ReactMethod
  fun isDeviceAdmin(promise: Promise) {
    try {
      promise.resolve(dpm().isAdminActive(adminComponent()))
    } catch (e: Exception) {
      promise.reject("DEVICE_ADMIN_ERROR", e)
    }
  }

  @ReactMethod
  fun requestDeviceAdmin(promise: Promise) {
    try {
      val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
        putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent())
        putExtra(
          DevicePolicyManager.EXTRA_ADD_EXPLANATION,
          "ReWakey uses device admin to make uninstall harder. You can turn it off in Settings."
        )
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("DEVICE_ADMIN_ERROR", e)
    }
  }

  @ReactMethod
  fun disableDeviceAdmin(promise: Promise) {
    try {
      if (dpm().isAdminActive(adminComponent())) {
        dpm().removeActiveAdmin(adminComponent())
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("DEVICE_ADMIN_ERROR", e)
    }
  }
}
