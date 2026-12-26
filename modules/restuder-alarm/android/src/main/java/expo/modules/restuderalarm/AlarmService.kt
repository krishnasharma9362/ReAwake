package expo.modules.restuderalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat

/**
 * The alarm itself. It runs as a foreground service, so Android keeps the audio
 * alive when the screen is off or the app is gone. JavaScript is not needed.
 */
class AlarmService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var player: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var vibrator: Vibrator? = null
  private var ringMinutes = 10
  private var activeAlarm: NativeAlarm? = null
  private var boostedVolume = false
  private var extraLoud = false
  private var boostStream = AudioManager.STREAM_MUSIC
  private var focusRequest: AudioFocusRequest? = null
  private var elapsed = 0.0
  private val store by lazy { AlarmStore(this) }

  private val stopRunnable = Runnable {
    stopAlarm(activeAlarm?.id)
  }

  private val rampRunnable = object : Runnable {
    override fun run() {
      val alarm = activeAlarm ?: return
      val current = player ?: return
      val target = alarm.maxVolume.toDouble().coerceIn(0.0, 1.0)
      val start = alarm.startVolume.toDouble().coerceIn(0.0, 1.0)
      val seconds = alarm.rampSeconds.coerceAtLeast(1)
      elapsed += 0.5
      val ratio = (elapsed / seconds).coerceAtMost(1.0)
      val smooth = ratio * ratio * (3 - 2 * ratio)
      val level = start + (target - start) * smooth
      try {
        current.setVolume(level.toFloat(), level.toFloat())
      } catch (_: Exception) {
        return
      }
      if (ratio < 1.0) handler.postDelayed(this, 500)
    }
  }

  /**
   * Extra-loud keeps the media stream at max while the alarm rings. Some phones
   * block stream changes, so this is best effort and never crashes the ring.
   */
  private val volumeHoldRunnable = object : Runnable {
    override fun run() {
      if (!extraLoud) return
      val manager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      if (manager != null) {
        try {
          val max = manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
          if (manager.getStreamVolume(AudioManager.STREAM_MUSIC) < max) {
            manager.setStreamVolume(AudioManager.STREAM_MUSIC, max, 0)
          }
        } catch (_: Exception) {
          // The phone locks the stream. In-app gain still stays at max.
        }
      }
      if (extraLoud) handler.postDelayed(this, 500)
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    ensureChannel()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val alarmId = intent?.getStringExtra("alarmId")
    if (intent?.action == ACTION_STOP) {
      stopAlarm(alarmId)
      return START_NOT_STICKY
    }
    if (alarmId == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    val alarm = store.find(alarmId)
    if (alarm == null) {
      store.clearRinging()
      stopSelf()
      return START_NOT_STICKY
    }
    val fromSnooze = intent.getBooleanExtra("fromSnooze", false)
    startRinging(alarm, fromSnooze)
    return START_NOT_STICKY
  }

  private fun startRinging(alarm: NativeAlarm, fromSnooze: Boolean) {
    // A second alarm replaces the first sound, never mixes with it.
    releasePlayer()
    activeAlarm = alarm
    ringMinutes = alarm.ringMinutes.coerceIn(1, 60)
    elapsed = 0.0
    extraLoud = alarm.extraLoud
    store.setRinging(alarm, System.currentTimeMillis(), fromSnooze)
    store.setLastScheduledAt(System.currentTimeMillis())

    startForeground(NOTIFICATION_ID, buildNotification(alarm))
    acquireWakeLock()
    startAudio(alarm)
    if (alarm.vibrate) startVibration()

    handler.removeCallbacks(stopRunnable)
    handler.postDelayed(stopRunnable, ringMinutes * 60_000L)
  }

  private fun startAudio(alarm: NativeAlarm) {
    val manager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    // ReWakey always rings on the media stream. The phone alarm and ringtone
    // streams are never used, so the media slider is the only control.
    val stream = AudioManager.STREAM_MUSIC
    requestFocus(manager, alarm)
    if ((alarm.boostSystemVolume || alarm.extraLoud) && manager != null) {
      try {
        if (store.originalAlarmVolume() < 0) {
          store.setOriginalAlarmVolume(manager.getStreamVolume(stream))
          boostStream = stream
        }
        val max = manager.getStreamMaxVolume(stream)
        if (manager.getStreamVolume(stream) < max) {
          manager.setStreamVolume(stream, max, 0)
          boostedVolume = true
        }
      } catch (_: SecurityException) {
        // Some phones lock the stream. In-app gain still works.
      }
    }
    if (alarm.extraLoud) handler.post(volumeHoldRunnable)

    val created = try {
      if (alarm.soundUri != null) {
        createFromUri(alarm.soundUri, alarm) ?: createFromResource(alarm.sound, alarm)
      } else {
        createFromResource(alarm.sound, alarm)
      }
    } catch (_: Exception) {
      null
    }

    val media = created ?: return
    val target = if (alarm.ramp) alarm.startVolume.toFloat() else alarm.maxVolume.toFloat()
    val safeTarget = target.coerceIn(0.0f, 1.0f)
    try {
      media.setVolume(safeTarget, safeTarget)
      media.start()
      player = media
    } catch (_: Exception) {
      media.release()
      return
    }
    if (alarm.ramp) handler.postDelayed(rampRunnable, 500)
  }

  /**
   * Media attributes only. The alarm follows the media stream, like music,
   * because the user asked for one single volume control.
   */
  private fun attributes(alarm: NativeAlarm): AudioAttributes =
    AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
      .build()

  /** Ask for audio focus, so other players lower their own sound. */
  private fun requestFocus(manager: AudioManager?, alarm: NativeAlarm) {
    if (manager == null) return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
          .setAudioAttributes(attributes(alarm))
          .setWillPauseWhenDucked(false)
          .build()
        manager.requestAudioFocus(request)
        focusRequest = request
      }
    } catch (_: Exception) {
      // Focus is a courtesy. The alarm still plays without it.
    }
  }

  private fun abandonFocus() {
    val request = focusRequest ?: return
    focusRequest = null
    val manager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        manager.abandonAudioFocusRequest(request)
      }
    } catch (_: Exception) {
      // Already gone.
    }
  }

  private fun createFromResource(sound: String, alarm: NativeAlarm): MediaPlayer? {
    val name = sound.lowercase().replace(Regex("[^a-z0-9_]"), "")
    val resId = resources.getIdentifier(name, "raw", packageName)
    if (resId == 0) return createFallback(alarm)
    val media = MediaPlayer()
    media.setAudioAttributes(attributes(alarm))
    val descriptor = resources.openRawResourceFd(resId) ?: return createFallback(alarm)
    try {
      media.setDataSource(descriptor.fileDescriptor, descriptor.startOffset, descriptor.length)
      media.isLooping = true
      media.prepare()
      return media
    } catch (_: Exception) {
      media.release()
      return createFallback(alarm)
    } finally {
      descriptor.close()
    }
  }

  private fun createFromUri(uri: String, alarm: NativeAlarm): MediaPlayer? {
    if (!uri.startsWith("file://")) return null
    return try {
      val media = MediaPlayer()
      media.setAudioAttributes(attributes(alarm))
      media.setDataSource(this, Uri.parse(uri))
      media.isLooping = true
      media.prepare()
      media
    } catch (_: Exception) {
      null
    }
  }

  private fun createFallback(alarm: NativeAlarm): MediaPlayer? {
    return try {
      val fallback = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
      val media = MediaPlayer()
      media.setAudioAttributes(attributes(alarm))
      media.setDataSource(this, fallback)
      media.isLooping = true
      media.prepare()
      media
    } catch (_: Exception) {
      null
    }
  }

  private fun startVibration() {
    val service = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
    vibrator = service
    val pattern = longArrayOf(0, 500, 350, 500, 350)
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        service.vibrate(VibrationEffect.createWaveform(pattern, 1))
      } else {
        @Suppress("DEPRECATION")
        service.vibrate(pattern, 1)
      }
    } catch (_: Exception) {
      // Some phones block vibration in this state.
    }
  }

  private fun acquireWakeLock() {
    val power = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
    if (wakeLock?.isHeld == true) return
    wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ReWakeyAlarm:ring").apply {
      setReferenceCounted(false)
      try {
        acquire(ringMinutes * 60_000L + 60_000L)
      } catch (_: Exception) {
        // Not fatal: the alarm still tries to ring.
      }
    }
  }

  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    if (manager.getNotificationChannel(CHANNEL_ID) != null) return
    val channel = NotificationChannel(
      CHANNEL_ID,
      "Alarm ringing",
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      description = "The screen that rings when an alarm is due. The alarm plays its own sound."
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setSound(null, null)
      enableVibration(false)
      setBypassDnd(true)
      setShowBadge(false)
    }
    manager.createNotificationChannel(channel)
  }

  private fun buildNotification(alarm: NativeAlarm): Notification {
    // The alarm opens the app through its own scheme, so the ring screen shows
    // at once even when the app was closed. The extra is a fallback for a phone
    // that drops the data URI.
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("rewakey://alarm/" + Uri.encode(alarm.id))).apply {
      setPackage(packageName)
      flags = Intent.FLAG_ACTIVITY_NEW_TASK or
        Intent.FLAG_ACTIVITY_CLEAR_TOP or
        Intent.FLAG_ACTIVITY_SINGLE_TOP
      putExtra("restuderRinging", alarm.id)
    }
    val openFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val openIntent = PendingIntent.getActivity(this, 9102, open, openFlags)

    val snoozeIntent = Intent(this, AlarmActionReceiver::class.java).apply {
      action = AlarmActionReceiver.ACTION_SNOOZE
      putExtra("alarmId", alarm.id)
    }
    val snooze = PendingIntent.getBroadcast(
      this,
      AlarmScheduler.requestCode(alarm.id) xor 71,
      snoozeIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val time = AlarmScheduler.humanTime(alarm.hour, alarm.minute)
    val title = if (alarm.label.isNotEmpty()) "${alarm.label} · $time" else "Alarm · $time"
    val mission = if (alarm.mission.isNotEmpty()) "Mission: ${alarm.mission}" else "Open ReWakey to stop the alarm"

    val builder = NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
      .setContentTitle(title)
      .setContentText(mission)
      .setStyle(NotificationCompat.BigTextStyle().bigText("$mission\nTap to open the alarm screen."))
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setOnlyAlertOnce(true)
      .setColor(0xFFE3B368.toInt())
      .setContentIntent(openIntent)
      .setFullScreenIntent(openIntent, alarm.fullScreen)

    if (alarm.snoozeLimit > 0) {
      builder.addAction(
        android.R.drawable.ic_popup_reminder,
        "Snooze ${alarm.snoozeMin} min",
        snooze
      )
    }
    builder.addAction(android.R.drawable.ic_menu_view, "Open alarm", openIntent)
    return builder.build()
  }

  /** Stops the sound, the vibration and the notice, and clears the ring state. */
  private fun stopAlarm(id: String?) {
    handler.removeCallbacksAndMessages(null)
    releasePlayer()
    stopVibration()
    store.clearRinging()
    releaseWakeLock()
    abandonFocus()
    restoreVolume()
    try {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } catch (_: Exception) {
      // The service already left the foreground.
    }
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
    manager?.cancel(NOTIFICATION_ID)
    activeAlarm = null
    stopSelf()
    if (id != null) store.setSnoozeCount(id, 0)
  }

  private fun releasePlayer() {
    val current = player ?: return
    player = null
    try {
      current.stop()
    } catch (_: Exception) {
      // Already stopped.
    }
    try {
      current.release()
    } catch (_: Exception) {
      // Already released.
    }
  }

  private fun stopVibration() {
    try {
      vibrator?.cancel()
    } catch (_: Exception) {
      // No vibration running.
    }
    vibrator = null
  }

  private fun releaseWakeLock() {
    val lock = wakeLock ?: return
    wakeLock = null
    try {
      if (lock.isHeld) lock.release()
    } catch (_: Exception) {
      // Already released.
    }
  }

  private fun restoreVolume() {
    extraLoud = false
    if (!boostedVolume) return
    boostedVolume = false
    val saved = store.originalAlarmVolume()
    store.setOriginalAlarmVolume(-1)
    if (saved < 0) return
    val manager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
    try {
      manager.setStreamVolume(boostStream, saved, 0)
    } catch (_: Exception) {
      // Some phones refuse the change. The volume stays as it is.
    }
  }

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    releasePlayer()
    stopVibration()
    releaseWakeLock()
    abandonFocus()
    restoreVolume()
    super.onDestroy()
  }

  companion object {
    const val CHANNEL_ID = "restuder_alarm_ring"
    const val NOTIFICATION_ID = 9102

    fun ring(context: Context, alarmId: String, fromSnooze: Boolean) {
      val intent = Intent(context, AlarmService::class.java).apply {
        putExtra("alarmId", alarmId)
        putExtra("fromSnooze", fromSnooze)
      }
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(intent)
        } else {
          context.startService(intent)
        }
      } catch (_: Exception) {
        // Android may block a background start. The notification still shows
        // the alarm through the scheduled alert, so the user is not abandoned.
      }
    }

    fun stop(context: Context, alarmId: String?) {
      val intent = Intent(context, AlarmService::class.java).apply {
        action = ACTION_STOP
        putExtra("alarmId", alarmId)
      }
      try {
        context.startService(intent)
      } catch (_: Exception) {
        val store = AlarmStore(context)
        store.clearRinging()
      }
    }

    const val ACTION_STOP = "expo.modules.restuderalarm.STOP"
  }
}

/** Receives the exact alarm from AlarmManager and starts the ring service. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra("alarmId") ?: return
    AlarmService.ring(context, id, false)
  }
}

/** Handles the snooze action in the alarm notification. */
class AlarmActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra("alarmId") ?: return
    when (intent.action) {
      ACTION_SNOOZE -> {
        val alarm = AlarmStore(context).find(id)
        val minutes = alarm?.snoozeMin ?: 0
        if (alarm != null && minutes > 0) {
          AlarmEngine.snooze(context, alarm, minutes)
        } else {
          AlarmService.stop(context, id)
        }
      }
    }
  }

  companion object {
    const val ACTION_SNOOZE = "expo.modules.restuderalarm.SNOOZE"
  }
}

/** Restores the alarm table after a restart, a clock change or an app update. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (
      action != Intent.ACTION_BOOT_COMPLETED &&
      action != Intent.ACTION_MY_PACKAGE_REPLACED &&
      action != Intent.ACTION_TIME_CHANGED &&
      action != Intent.ACTION_TIMEZONE_CHANGED &&
      action != "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED"
    ) {
      return
    }
    AlarmEngine.restoreAll(context)
  }
}

/** Alarm actions shared by the module and the receivers. */
object AlarmEngine {
  fun restoreAll(context: Context) {
    val store = AlarmStore(context)
    try {
      AlarmScheduler.rescheduleAll(context, store)
    } catch (error: Exception) {
      store.setLastError(error.message ?: "Could not restore alarms.")
    }
  }

  fun dismiss(context: Context, id: String?) {
    val store = AlarmStore(context)
    val ringing = store.ringing()
    val ringingId = ringing?.optString("id")
    if (id == null || id == ringingId) {
      AlarmService.stop(context, ringingId)
    }
    if (id != null) {
      store.setSnoozeCount(id, 0)
      val alarm = store.find(id)
      if (alarm != null) {
        // One-time alarms are finished after they ring once.
        if (alarm.days.isEmpty()) {
          val updated = alarm.copy(enabled = false)
          store.writeAll(store.readAll().map { if (it.id == alarm.id) updated else it })
          AlarmScheduler.cancel(context, alarm.id, store)
        } else {
          val at = AlarmScheduler.nextTriggerMillis(alarm, System.currentTimeMillis() + 60_000L)
          if (at > 0) AlarmScheduler.schedule(context, alarm, at, store)
        }
      }
    }
  }

  fun snooze(context: Context, alarm: NativeAlarm, minutes: Int): Long {
    val store = AlarmStore(context)
    val count = store.snoozeCount(alarm.id) + 1
    store.setSnoozeCount(alarm.id, count)
    AlarmService.stop(context, alarm.id)
    val at = System.currentTimeMillis() + minutes * 60_000L
    return AlarmScheduler.schedule(context, alarm, at, store)
  }

  fun snoozeById(context: Context, id: String, minutes: Int): Long {
    val alarm = AlarmStore(context).find(id) ?: return -1L
    return snooze(context, alarm, minutes)
  }

  fun stopRinging(context: Context) {
    val store = AlarmStore(context)
    val ringing = store.ringing() ?: return
    AlarmService.stop(context, ringing.optString("id"))
  }

  fun scheduleTest(context: Context, alarm: NativeAlarm, seconds: Int, store: AlarmStore): Long {
    store.writeAll(store.readAll().filter { it.id != alarm.id } + alarm)
    val at = System.currentTimeMillis() + seconds.coerceIn(1, 3600) * 1000L
    return AlarmScheduler.schedule(context, alarm, at, store)
  }
}
