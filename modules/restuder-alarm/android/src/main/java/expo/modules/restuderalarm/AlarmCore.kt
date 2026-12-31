package expo.modules.restuderalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/**
 * One alarm as the native engine knows it. The JavaScript side sends the whole
 * list, so a phone restart can rebuild every alarm without the app running.
 */
data class NativeAlarm(
  val id: String,
  val hour: Int,
  val minute: Int,
  val days: List<Int>,
  val label: String,
  val sound: String,
  val soundUri: String?,
  /** Stable mission ids, in the order the user picked them. */
  val missionIds: List<String>,
  val mission: String,
  val snoozeMin: Int,
  val snoozeLimit: Int,
  val ramp: Boolean,
  val startVolume: Float,
  val rampSeconds: Int,
  val maxVolume: Float,
  val vibrate: Boolean,
  val fullScreen: Boolean,
  val ringMinutes: Int,
  val enabled: Boolean,
  val boostSystemVolume: Boolean,
  /** Extra-loud: hold the media stream at maximum while ringing. */
  val extraLoud: Boolean,
  /** "media" or "alarm". Chooses the audio stream the player follows. */
  val audioMode: String
) {
  fun toJson(): JSONObject {
    val json = JSONObject()
    json.put("id", id)
    json.put("hour", hour)
    json.put("minute", minute)
    json.put("days", JSONArray(days))
    json.put("label", label)
    json.put("sound", sound)
    json.put("soundUri", soundUri ?: JSONObject.NULL)
    json.put("missionIds", JSONArray(missionIds))
    json.put("mission", mission)
    json.put("snoozeMin", snoozeMin)
    json.put("snoozeLimit", snoozeLimit)
    json.put("ramp", ramp)
    json.put("startVolume", startVolume.toDouble())
    json.put("rampSeconds", rampSeconds)
    json.put("maxVolume", maxVolume.toDouble())
    json.put("vibrate", vibrate)
    json.put("fullScreen", fullScreen)
    json.put("ringMinutes", ringMinutes)
    json.put("enabled", enabled)
    json.put("boostSystemVolume", boostSystemVolume)
    json.put("extraLoud", extraLoud)
    json.put("audioMode", audioMode)
    return json
  }

  companion object {
    fun fromJson(json: JSONObject): NativeAlarm {
      val days = mutableListOf<Int>()
      val rawDays = json.optJSONArray("days")
      if (rawDays != null) {
        for (index in 0 until rawDays.length()) days.add(rawDays.optInt(index))
      }
      val uri = if (json.isNull("soundUri")) null else json.optString("soundUri").ifEmpty { null }
      val missionIds = mutableListOf<String>()
      val rawMissions = json.optJSONArray("missionIds")
      if (rawMissions != null) {
        for (index in 0 until rawMissions.length()) {
          val value = rawMissions.optString(index)
          if (value.isNotEmpty()) missionIds.add(value)
        }
      }
      return NativeAlarm(
        id = json.optString("id"),
        hour = json.optInt("hour", 7),
        minute = json.optInt("minute", 0),
        days = days,
        label = json.optString("label"),
        sound = json.optString("sound", "siren"),
        soundUri = uri,
        missionIds = missionIds,
        mission = json.optString("mission"),
        snoozeMin = json.optInt("snoozeMin", 5),
        snoozeLimit = json.optInt("snoozeLimit", 1),
        ramp = json.optBoolean("ramp", false),
        startVolume = json.optDouble("startVolume", 0.2).toFloat(),
        rampSeconds = json.optInt("rampSeconds", 30),
        maxVolume = json.optDouble("maxVolume", 1.0).toFloat(),
        vibrate = json.optBoolean("vibrate", true),
        fullScreen = json.optBoolean("fullScreen", true),
        ringMinutes = json.optInt("ringMinutes", 10),
        enabled = json.optBoolean("enabled", true),
        boostSystemVolume = json.optBoolean("boostSystemVolume", false),
        extraLoud = json.optBoolean("extraLoud", false),
        // Media is the only stream. An alarm saved by an older build may still
        // say "alarm", so it is forced to media here.
        audioMode = "media"
      )
    }
  }
}

/** Persistent alarm definitions and engine state. Survives process death. */
class AlarmStore(context: Context) {
  private val prefs = context.applicationContext
    .getSharedPreferences("restuder_alarm_engine", Context.MODE_PRIVATE)

  fun readAll(): List<NativeAlarm> {
    val raw = prefs.getString(KEY_ALARMS, null) ?: return emptyList()
    return try {
      val array = JSONArray(raw)
      (0 until array.length()).mapNotNull { index ->
        val item = array.optJSONObject(index) ?: return@mapNotNull null
        NativeAlarm.fromJson(item)
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun writeAll(alarms: List<NativeAlarm>) {
    val array = JSONArray()
    for (alarm in alarms) array.put(alarm.toJson())
    prefs.edit().putString(KEY_ALARMS, array.toString()).apply()
  }

  fun find(id: String): NativeAlarm? = readAll().firstOrNull { it.id == id }

  fun remove(id: String) {
    writeAll(readAll().filter { it.id != id })
  }

  fun lastScheduledAt(): Long = prefs.getLong(KEY_LAST_SCHEDULED, 0L)

  fun setLastScheduledAt(value: Long) {
    prefs.edit().putLong(KEY_LAST_SCHEDULED, value).apply()
  }

  fun lastError(): String = prefs.getString(KEY_LAST_ERROR, "") ?: ""

  fun setLastError(value: String) {
    prefs.edit().putString(KEY_LAST_ERROR, value).apply()
  }

  fun triggers(): Map<String, Long> {
    val raw = prefs.getString(KEY_TRIGGERS, "{}") ?: "{}"
    val out = mutableMapOf<String, Long>()
    try {
      val json = JSONObject(raw)
      for (key in json.keys()) out[key] = json.optLong(key)
    } catch (_: Exception) {
      // A broken entry just means no trigger is shown.
    }
    return out
  }

  fun setTrigger(id: String, at: Long) {
    val current = triggers().toMutableMap()
    current[id] = at
    val json = JSONObject()
    for ((key, value) in current) json.put(key, value)
    prefs.edit().putString(KEY_TRIGGERS, json.toString()).apply()
  }

  fun clearTrigger(id: String) {
    val current = triggers().toMutableMap()
    current.remove(id)
    val json = JSONObject()
    for ((key, value) in current) json.put(key, value)
    prefs.edit().putString(KEY_TRIGGERS, json.toString()).apply()
  }

  fun clearAllTriggers() {
    prefs.edit().putString(KEY_TRIGGERS, "{}").apply()
  }

  /** The alarm that is ringing now, or null. */
  fun ringing(): JSONObject? {
    val raw = prefs.getString(KEY_RINGING, null) ?: return null
    return try {
      JSONObject(raw)
    } catch (_: Exception) {
      null
    }
  }

  fun setRinging(alarm: NativeAlarm, startedAt: Long, fromSnooze: Boolean) {
    val json = alarm.toJson()
    json.put("startedAt", startedAt)
    json.put("fromSnooze", fromSnooze)
    json.put("snoozeCount", snoozeCount(alarm.id))
    if (alarm.id.startsWith("wake:")) {
      json.put("wakeCheckId", alarm.id.removePrefix("wake:"))
      json.put("snoozeCount", 0)
    }
    prefs.edit().putString(KEY_RINGING, json.toString()).apply()
  }

  fun clearRinging() {
    prefs.edit().remove(KEY_RINGING).apply()
  }

  fun snoozeCount(id: String): Int = prefs.getInt("snooze_$id", 0)

  fun setSnoozeCount(id: String, value: Int) {
    prefs.edit().putInt("snooze_$id", value).apply()
  }

  fun originalAlarmVolume(): Int = prefs.getInt(KEY_ORIGINAL_VOLUME, -1)

  fun setOriginalAlarmVolume(value: Int) {
    prefs.edit().putInt(KEY_ORIGINAL_VOLUME, value).apply()
  }

  /* ------------------------- Wake-up Check rings ------------------------- */

  fun readWakeChecks(): List<WakeCheck> {
    val raw = prefs.getString(KEY_WAKE_CHECKS, null) ?: return emptyList()
    return try {
      val array = JSONArray(raw)
      (0 until array.length()).mapNotNull { index ->
        val item = array.optJSONObject(index) ?: return@mapNotNull null
        WakeCheck.fromJson(item)
      }
    } catch (_: Exception) {
      emptyList()
    }
  }

  fun writeWakeChecks(checks: List<WakeCheck>) {
    val array = JSONArray()
    for (check in checks) array.put(check.toJson())
    prefs.edit().putString(KEY_WAKE_CHECKS, array.toString()).apply()
  }

  fun findWakeCheck(id: String): WakeCheck? = readWakeChecks().firstOrNull { it.id == id }

  fun putWakeCheck(check: WakeCheck) {
    writeWakeChecks(readWakeChecks().filter { it.id != check.id } + check)
  }

  fun removeWakeCheck(id: String) {
    writeWakeChecks(readWakeChecks().filter { it.id != id })
    clearTrigger(wakeCheckKey(id))
  }

  /* ------------------------------ Ring log ------------------------------ */

  fun ringLog(): JSONArray {
    val raw = prefs.getString(KEY_RING_LOG, "[]") ?: "[]"
    return try {
      JSONArray(raw)
    } catch (_: Exception) {
      JSONArray()
    }
  }

  /** Keep the last 10 ring attempts, so Reliability can show real evidence. */
  fun addRingLog(entry: JSONObject) {
    val current = ringLog()
    val next = JSONArray()
    next.put(entry)
    val limit = minOf(current.length(), 9)
    for (index in 0 until limit) next.put(current.opt(index))
    prefs.edit().putString(KEY_RING_LOG, next.toString()).apply()
  }

  private companion object {
    const val KEY_ALARMS = "alarms"
    const val KEY_LAST_SCHEDULED = "last_scheduled_at"
    const val KEY_LAST_ERROR = "last_error"
    const val KEY_TRIGGERS = "triggers"
    const val KEY_RINGING = "ringing"
    const val KEY_ORIGINAL_VOLUME = "original_alarm_volume"
    const val KEY_WAKE_CHECKS = "wake_checks"
    const val KEY_RING_LOG = "ring_log"
  }
}

/** One Wake-up Check that must ring full-screen at an exact time. */
data class WakeCheck(
  val id: String,
  val at: Long,
  val sound: String
) {
  fun toJson(): JSONObject {
    val json = JSONObject()
    json.put("id", id)
    json.put("at", at)
    json.put("sound", sound)
    return json
  }

  companion object {
    fun fromJson(json: JSONObject): WakeCheck = WakeCheck(
      id = json.optString("id"),
      at = json.optLong("at", 0L),
      sound = json.optString("sound", "beeps")
    )
  }
}

fun wakeCheckKey(id: String): String = "wake:$id"

/** Build the alarm shape the ring service plays for a Wake-up Check. */
fun WakeCheck.toRingAlarm(): NativeAlarm = NativeAlarm(
  id = wakeCheckKey(id),
  hour = 0,
  minute = 0,
  days = emptyList(),
  label = "Wake-up Check",
  sound = sound,
  soundUri = null,
  missionIds = emptyList(),
  mission = "Type the quote to finish",
  snoozeMin = 0,
  snoozeLimit = 0,
  ramp = false,
  startVolume = 1f,
  rampSeconds = 1,
  maxVolume = 1f,
  vibrate = true,
  fullScreen = true,
  ringMinutes = 60,
  enabled = true,
  boostSystemVolume = true,
  extraLoud = true,
  audioMode = "media"
)

/**
 * Schedules real Android alarms. An alarm is a PendingIntent for the alarm
 * broadcast, held by AlarmManager, so the app process does not matter.
 */
object AlarmScheduler {
  const val ACTION_RING = "expo.modules.restuderalarm.RING"

  fun canScheduleExact(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
    return manager.canScheduleExactAlarms()
  }

  fun requestCode(id: String): Int = id.hashCode()

  fun ringIntent(context: Context, id: String): Intent =
    Intent(context, AlarmReceiver::class.java).apply {
      action = ACTION_RING
      data = Uri.parse("rewakey://alarm/" + Uri.encode(id))
      putExtra("alarmId", id)
    }

  fun pendingIntent(context: Context, id: String): PendingIntent {
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    return PendingIntent.getBroadcast(context, requestCode(id), ringIntent(context, id), flags)
  }

  fun nextTriggerMillis(alarm: NativeAlarm, from: Long): Long {
    if (!alarm.enabled) return -1L
    val calendar = Calendar.getInstance()
    calendar.timeInMillis = from
    calendar.set(Calendar.SECOND, 0)
    calendar.set(Calendar.MILLISECOND, 0)
    calendar.set(Calendar.HOUR_OF_DAY, alarm.hour)
    calendar.set(Calendar.MINUTE, alarm.minute)
    if (calendar.timeInMillis <= from) {
      calendar.add(Calendar.DAY_OF_YEAR, 1)
    }
    if (alarm.days.isEmpty()) return calendar.timeInMillis
    for (offset in 0..7) {
      val day = calendar.get(Calendar.DAY_OF_WEEK) - 1
      if (alarm.days.contains(day) && calendar.timeInMillis > from) {
        return calendar.timeInMillis
      }
      calendar.add(Calendar.DAY_OF_YEAR, 1)
    }
    return -1L
  }

  /** Schedule a Wake-up Check ring at an exact wall-clock time. */
  fun scheduleWakeCheck(context: Context, check: WakeCheck, store: AlarmStore): Long {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return -1L
    if (check.at <= System.currentTimeMillis()) return -1L
    store.putWakeCheck(check)
    val intent = Intent(context, WakeCheckReceiver::class.java).apply {
      action = ACTION_WAKE_CHECK
      data = Uri.parse("rewakey://wake-check/" + Uri.encode(check.id))
      putExtra("checkId", check.id)
    }
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val pending = PendingIntent.getBroadcast(context, requestCode(wakeCheckKey(check.id)), intent, flags)
    return try {
      if (canScheduleExact(context)) {
        val info = showIntent(context)
        if (info != null) {
          manager.setAlarmClock(AlarmManager.AlarmClockInfo(check.at, info), pending)
        } else {
          manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, check.at, pending)
        }
      } else {
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, check.at, pending)
      }
      store.setTrigger(wakeCheckKey(check.id), check.at)
      check.at
    } catch (error: Exception) {
      store.setLastError(error.message ?: "Android refused the wake-up check.")
      -1L
    }
  }

  fun cancelWakeCheck(context: Context, id: String, store: AlarmStore) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
    val intent = Intent(context, WakeCheckReceiver::class.java).apply {
      action = ACTION_WAKE_CHECK
      data = Uri.parse("rewakey://wake-check/" + Uri.encode(id))
    }
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    try {
      manager?.cancel(PendingIntent.getBroadcast(context, requestCode(wakeCheckKey(id)), intent, flags))
    } catch (_: Exception) {
      // Nothing scheduled.
    }
    store.removeWakeCheck(id)
  }

  /** Re-schedule every stored Wake-up Check after boot, update or clock change. */
  fun rescheduleWakeChecks(context: Context, store: AlarmStore) {
    val now = System.currentTimeMillis()
    val checks = store.readWakeChecks()
    store.writeWakeChecks(emptyList())
    for (check in checks) {
      if (check.at > now + 1000L) {
        scheduleWakeCheck(context, check, store)
      } else {
        store.clearTrigger(wakeCheckKey(check.id))
      }
    }
  }

  const val ACTION_WAKE_CHECK = "expo.modules.restuderalarm.WAKE_CHECK"

  fun showIntent(context: Context): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: return null
    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
    val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    return PendingIntent.getActivity(context, 9101, launch, flags)
  }

  /** Schedules one alarm. Returns its trigger time, or -1 on a failure. */
  fun schedule(context: Context, alarm: NativeAlarm, at: Long, store: AlarmStore): Long {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return -1
    val pending = pendingIntent(context, alarm.id)
    return try {
      if (canScheduleExact(context)) {
        val info = showIntent(context)
        if (info != null) {
          manager.setAlarmClock(AlarmManager.AlarmClockInfo(at, info), pending)
        } else {
          manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
        }
      } else {
        // No exact-alarm access: the alarm still fires, but Android may move it.
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending)
        store.setLastError(
          "Exact alarms are not allowed on this phone. Android may ring a few minutes late."
        )
      }
      store.setTrigger(alarm.id, at)
      at
    } catch (error: Exception) {
      store.setLastError(error.message ?: "Android refused the alarm.")
      -1L
    }
  }

  fun cancel(context: Context, id: String, store: AlarmStore) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
    try {
      manager?.cancel(pendingIntent(context, id))
    } catch (_: Exception) {
      // Nothing scheduled.
    }
    store.clearTrigger(id)
  }

  /**
   * Schedules every enabled alarm from the store and writes the trigger table.
   * This runs on boot, on a clock change and after an app update.
   */
  fun rescheduleAll(context: Context, store: AlarmStore): Int {
    cancelAll(context, store)
    val now = System.currentTimeMillis()
    var count = 0
    for (alarm in store.readAll()) {
      if (!alarm.enabled) continue
      val at = nextTriggerMillis(alarm, now)
      if (at <= 0) continue
      if (schedule(context, alarm, at, store) > 0) count += 1
    }
    store.setLastScheduledAt(now)
    return count
  }

  fun cancelAll(context: Context, store: AlarmStore) {
    val manager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
    for (alarm in store.readAll()) {
      try {
        manager?.cancel(pendingIntent(context, alarm.id))
      } catch (_: Exception) {
        // Keep going: one bad entry must not stop the rest.
      }
    }
    store.clearAllTriggers()
  }

  fun humanTime(hour: Int, minute: Int): String =
    String.format(Locale.US, "%02d:%02d", hour, minute)
}
