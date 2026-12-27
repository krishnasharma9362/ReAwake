package com.redevelops.rewakey

import android.content.pm.ApplicationInfo
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.android.play.core.integrity.IntegrityManagerFactory
import com.google.android.play.core.integrity.IntegrityTokenRequest

class PlayIntegrityModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "PlayIntegrity"

  private fun cloudProjectNumber(): Long {
    return try {
      val appInfo = reactContext.packageManager.getApplicationInfo(
        reactContext.packageName,
        android.content.pm.PackageManager.GET_META_DATA
      )
      appInfo.metaData?.getLong("com.redevelops.rewakey.PLAY_INTEGRITY_CLOUD_PROJECT_NUMBER", 0L) ?: 0L
    } catch (e: Exception) {
      0L
    }
  }

  @ReactMethod
  fun getIntegrityToken(action: String, promise: Promise) {
    val projectNumber = cloudProjectNumber()
    if (projectNumber <= 0L) {
      promise.resolve(null)
      return
    }
    try {
      val manager = IntegrityManagerFactory.create(reactContext)
      val request = IntegrityTokenRequest.builder()
        .setCloudProjectNumber(projectNumber)
        .build()
      manager.requestIntegrityToken(request)
        .addOnSuccessListener { response ->
          promise.resolve(response.token())
        }
        .addOnFailureListener {
          promise.resolve(null)
        }
    } catch (e: Exception) {
      promise.resolve(null)
    }
  }
}
