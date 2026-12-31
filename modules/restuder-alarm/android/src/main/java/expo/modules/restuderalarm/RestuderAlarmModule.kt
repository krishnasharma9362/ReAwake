package expo.modules.restuderalarm

import android.app.NotificationManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray
import org.json.JSONObject

/**
 * The JavaScript bridge. All alarm work happens in Android; this module only
 * hands over the alarm list and reads the real system state back.
 */
class RestuderAlarmModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "The app context is not ready." }

  override fun definition() = ModuleDefinition {
    Name("RestuderAlarm")

    Events("onAlarmChanged", "onVolumeBlocked")

    /** Replaces the native alarm table and reschedules every alarm. */
    AsyncFunction("syncAlarms") { json: String ->
      syncAlarms(json)
    }

    /** Stops the ringing alarm. Used after a mission is solved or snoozed. */
    AsyncFunction("stopAlarm") { alarmId: String? ->
      AlarmEngine.dismiss(context, alarmId)
      statusJson()
    }

    /** Schedules the same alarm again after a few minutes. */
    AsyncFunction("snoozeAlarm") { alarmId: String, minutes: Int ->
      val at = AlarmEngine.snoozeById(context, alarmId, minutes)
      val result = JSONObject()
      result.put("triggerAt", at)
      result.toString()
    }

    /** Pauses or resumes the ring sound while a mission runs. */
    AsyncFunction("setAlarmPaused") { alarmId: String?, paused: Boolean ->
      AlarmService.setPaused(context, alarmId, paused)
      true
    }

    /** Schedules the full-screen Wake-up Check ring at its exact time. */
    AsyncFunction("scheduleWakeCheck") { checkId: String, at: Long, sound: String ->
      val store = AlarmStore(context)
      val check = WakeCheck(id = checkId, at = at, sound = sound.ifEmpty { "beeps" })
      AlarmScheduler.scheduleWakeCheck(context, check, store) > 0L
    }

    /** Stops a ringing Wake-up Check and removes its schedule. */
    AsyncFunction("cancelWakeCheck") { checkId: String ->
      val store = AlarmStore(context)
      val ringing = store.ringing()
      if (ringing != null && ringing.optString("wakeCheckId") == checkId) {
        AlarmService.stop(context, wakeCheckKey(checkId))
      }
      AlarmScheduler.cancelWakeCheck(context, checkId, store)
      true
    }

    /** Rings through the real alarm path after a short delay. */
    AsyncFunction("testAlarm") { json: String, seconds: Int ->
      val alarm = NativeAlarm.fromJson(JSONObject(json))
      val store = AlarmStore(context)
      val at = AlarmEngine.scheduleTest(context, alarm, seconds, store)
      store.setLastScheduledAt(System.currentTimeMillis())
      val result = JSONObject()
      result.put("triggerAt", at)
      result.put("exactAllowed", AlarmScheduler.canScheduleExact(context))
      result.toString()
    }

    /** Real permission and scheduling state for the diagnostics screen. */
    AsyncFunction("status") {
      statusJson()
    }

    AsyncFunction("ringing") {
      val ringing = AlarmStore(context).ringing() ?: return@AsyncFunction "null"
      ringing.toString()
    }

    AsyncFunction("dismissNotification") {
      AlarmEngine.stopRinging(context)
      true
    }

    /** Hides the system bars on the ringing screen, and puts them back after. */
    AsyncFunction("setImmersive") { enabled: Boolean ->
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      activity.runOnUiThread {
        val controller = WindowInsetsControllerCompat(
          activity.window,
          activity.window.decorView
        )
        if (enabled) {
          controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
          controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
          controller.show(WindowInsetsCompat.Type.systemBars())
        }
      }
      true
    }

    /** Reads the media stream volume as a percentage. */
    AsyncFunction("alarmVolume") {
      val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      val result = JSONObject()
      if (manager == null) {
        result.put("supported", false)
      } else {
        result.put("supported", true)
        result.put("current", manager.getStreamVolume(AudioManager.STREAM_MUSIC))
        result.put("max", manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC))
        result.put("fixed", manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC) <= 1)
      }
      result.toString()
    }

    /** Sets the media stream volume once, after the user says yes. */
    AsyncFunction("setAlarmVolume") { percent: Int ->
      val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        ?: return@AsyncFunction false
      try {
        val max = manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
        val value = (max * percent.coerceIn(0, 100) / 100.0).toInt()
        manager.setStreamVolume(AudioManager.STREAM_MUSIC, value, 0)
        true
      } catch (_: SecurityException) {
        false
      }
    }

    /**
     * Blocks the volume-down and mute keys while the ring screen is in front.
     * This only works while ReWakey owns the screen, which is all Android
     * allows an ordinary app to do.
     */
    AsyncFunction("setVolumeGuard") { enabled: Boolean ->
      VolumeKeyGuard.active = enabled
      if (enabled) {
        VolumeKeyGuard.onBlocked = {
          try {
            sendEvent("onVolumeBlocked", mapOf("key" to "volume_down"))
          } catch (_: Exception) {
            // The app is not listening.
          }
        }
      } else {
        VolumeKeyGuard.onBlocked = null
      }
      true
    }

    /** Copies a short text, for example a referral code. */
    AsyncFunction("copyText") { text: String ->
      val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        ?: return@AsyncFunction false
      try {
        clipboard.setPrimaryClip(ClipData.newPlainText("ReWakey", text))
        true
      } catch (_: Exception) {
        false
      }
    }

    /** Opens a real Android settings screen. Returns false if none exists. */
    AsyncFunction("openSettings") { kind: String ->
      openSettings(kind)
    }
  }

  private fun syncAlarms(json: String): String {
    val store = AlarmStore(context)
    val errors = JSONArray()
    val alarms = mutableListOf<NativeAlarm>()
    try {
      val array = JSONArray(json)
      for (index in 0 until array.length()) {
        val item = array.optJSONObject(index) ?: continue
        alarms.add(NativeAlarm.fromJson(item))
      }
    } catch (error: Exception) {
      errors.put("The alarm list could not be read: ${error.message}")
      val failed = JSONObject()
      failed.put("scheduled", 0)
      failed.put("exactAllowed", false)
      failed.put("errors", errors)
      return failed.toString()
    }

    if (alarms.isEmpty()) {
      AlarmScheduler.cancelAll(context, store)
      store.writeAll(emptyList())
      store.setLastScheduledAt(System.currentTimeMillis())
      store.setLastError("")
      return report(0, errors, store)
    }

    // Write first, so a process death between the two steps still restores.
    store.writeAll(alarms)
    val scheduled = try {
      AlarmScheduler.rescheduleAll(context, store)
    } catch (error: Exception) {
      errors.put(error.message ?: "Android refused to schedule the alarms.")
      0
    }
    if (scheduled == 0 && alarms.any { it.enabled }) {
      errors.put("No alarm could be scheduled. Check the exact alarm permission.")
    }
    if (errors.length() > 0 && store.lastError().isEmpty()) {
      store.setLastError(errors.optString(0))
    }
    return report(scheduled, errors, store)
  }

  private fun report(scheduled: Int, errors: JSONArray, store: AlarmStore): String {
    val triggers = store.triggers()
    val next = triggers.values.filter { it > System.currentTimeMillis() }.minOrNull() ?: 0L
    val result = JSONObject()
    result.put("scheduled", scheduled)
    result.put("exactAllowed", AlarmScheduler.canScheduleExact(context))
    result.put("nextTriggerAt", next)
    result.put("lastScheduledAt", store.lastScheduledAt())
    result.put("lastError", store.lastError())
    result.put("errors", errors)
    return result.toString()
  }

  private fun statusJson(): String {
    val store = AlarmStore(context)
    val triggers = store.triggers()
    val now = System.currentTimeMillis()
    val registered = JSONArray()
    for ((id, at) in triggers) {
      if (at <= now) continue
      val item = JSONObject()
      item.put("id", id)
      item.put("triggerAt", at)
      registered.put(item)
    }
    val next = registered.let { list ->
      (0 until list.length())
        .map { list.getJSONObject(it).optLong("triggerAt") }
        .minOrNull() ?: 0L
    }

    val result = JSONObject()
    result.put("sdk", Build.VERSION.SDK_INT)
    result.put("manufacturer", Build.MANUFACTURER ?: "")
    result.put("exactAllowed", AlarmScheduler.canScheduleExact(context))
    val notifications = NotificationManagerCompat.from(context).areNotificationsEnabled()
    result.put("notificationsAllowed", notifications)
    result.put("fullScreenAllowed", fullScreenAllowed())
    result.put("batteryUnrestricted", batteryUnrestricted())
    result.put("registered", registered)
    result.put("nextTriggerAt", next)
    result.put("lastScheduledAt", store.lastScheduledAt())
    result.put("lastError", store.lastError())
    result.put("ringing", store.ringing()?.toString() ?: JSONObject.NULL)
    result.put("ringLog", store.ringLog())
    val wakeChecks = JSONArray()
    for (check in store.readWakeChecks()) {
      val item = JSONObject()
      item.put("id", check.id)
      item.put("at", check.at)
      wakeChecks.put(item)
    }
    result.put("wakeChecks", wakeChecks)

    val manager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    if (manager == null) {
      result.put("alarmVolume", JSONObject.NULL)
    } else {
      val volume = JSONObject()
      volume.put("current", manager.getStreamVolume(AudioManager.STREAM_MUSIC))
      volume.put("max", manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC))
      result.put("alarmVolume", volume)
    }
    return result.toString()
  }

  private fun fullScreenAllowed(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return true
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      ?: return false
    return manager.canUseFullScreenIntent()
  }

  private fun batteryUnrestricted(): Boolean {
    val power = context.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return false
    return power.isIgnoringBatteryOptimizations(context.packageName)
  }

  /**
   * Opens a settings screen that is specific to ReWakey, never the full list
   * of every app. Each branch has one fallback: this app's App Info page.
   */
  private fun openSettings(kind: String): Boolean {
    val packageUri = Uri.parse("package:" + context.packageName)
    val intent: Intent? = when (kind) {
      "exact" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).setData(packageUri)
      } else {
        appDetails(packageUri)
      }
      "fullscreen" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT).setData(packageUri)
      } else {
        appDetails(packageUri)
      }
      "battery" -> {
        // The app-specific exemption request. Android shows one dialog for
        // ReWakey only. A phone without this screen falls back to App Info.
        val request = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS)
          .setData(packageUri)
        if (canOpen(request)) request else appDetails(packageUri)
      }
      "batteryList" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
      "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
        putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
        putExtra("android.provider.extra.APP_PACKAGE", context.packageName)
      }
      // Brands that stop background apps add their own switch. These are the
      // known screens; a phone without one falls back to App Info below.
      "autostart" -> autoStartIntent() ?: appDetails(packageUri)
      else -> appDetails(packageUri)
    }
    if (intent == null) return false
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return try {
      context.startActivity(intent)
      true
    } catch (_: Exception) {
      try {
        context.startActivity(appDetails(packageUri))
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  /** The vendor autostart page for the big Android brands, when it exists. */
  private fun autoStartIntent(): Intent? {
    val candidates = listOf(
      "com.miui.securitycenter" to "com.miui.permcenter.autostart.AutoStartManagementActivity",
      "com.coloros.safecenter" to "com.coloros.safecenter.permission.startup.StartupAppListActivity",
      "com.oppo.safe" to "com.oppo.safe.permission.startup.StartupAppListActivity",
      "com.realme.securitycheck" to "com.realme.securitycheck.permission.startup.StartupAppListActivity",
      "com.vivo.permissionmanager" to "com.vivo.permissionmanager.activity.BgStartUpManagerActivity",
      "com.iqoo.secure" to "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity",
      "com.samsung.android.lool" to "com.samsung.android.sm.ui.battery.BatteryActivity",
      "com.huawei.systemmanager" to "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity",
      "com.oneplus.security" to "com.oneplus.security.chainlaunch.view.ChainLaunchAppListActivity",
    )
    for ((pkg, cls) in candidates) {
      val intent = Intent().setComponent(android.content.ComponentName(pkg, cls))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      if (canOpen(intent)) return intent
    }
    return null
  }

  private fun appDetails(packageUri: Uri): Intent =
    Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(packageUri)

  private fun canOpen(intent: Intent): Boolean =
    try {
      context.packageManager.resolveActivity(intent, 0) != null
    } catch (_: Exception) {
      false
    }
}
