package com.redevelops.rewakey

import android.content.ComponentName
import android.content.pm.PackageManager
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * Switches the launcher icon between the black and the white mark.
 *
 * Both launcher entries are activity-alias records for MainActivity, so the
 * alarms, notifications and deep links still open the same activity. Android
 * keeps the enabled alias across restarts, so the choice survives a reboot
 * without help from JavaScript.
 */
class AppIconModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "AppIcon"

  @ReactMethod
  fun setLogo(white: Boolean, promise: Promise) {
    try {
      val context = reactApplicationContext
      val pkg = context.packageName
      val manager = context.packageManager
      val black = ComponentName(pkg, "$pkg.MainActivityBlack")
      val whiteAlias = ComponentName(pkg, "$pkg.MainActivityWhite")
      val enable = if (white) whiteAlias else black
      val disable = if (white) black else whiteAlias

      // Turn the target on first. If the second call failed, the phone would
      // still show one working icon instead of none.
      manager.setComponentEnabledSetting(
        enable,
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
        PackageManager.DONT_KILL_APP,
      )
      manager.setComponentEnabledSetting(
        disable,
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        PackageManager.DONT_KILL_APP,
      )
      context
        .getSharedPreferences(PREFS, 0)
        .edit()
        .putBoolean(KEY_WHITE, white)
        .apply()
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject("icon_switch_failed", error.message, error)
    }
  }

  @ReactMethod
  fun getLogo(promise: Promise) {
    promise.resolve(
      reactApplicationContext.getSharedPreferences(PREFS, 0).getBoolean(KEY_WHITE, false),
    )
  }

  private companion object {
    const val PREFS = "rewakey_ui"
    const val KEY_WHITE = "logo_white"
  }
}
