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
  private var screenLock: PowerManager.WakeLock? = null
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
   * The system media volume climbs from the saved level to max while the alarm
   * rings, then stays at max. A user who presses volume-down is corrected on
   * the next tick. This is best effort and never crashes the ring.
   */
  private val volumeHoldRunnable = object : Runnable {
    override fun run() {
      val manager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
      if (manager != null) {
        try {
          val max = manager.getStreamMaxVolume(AudioManager.STREAM_MUSIC)
          val now = manager.getStreamVolume(AudioManager.STREAM_MUSIC)
          val target = max
          if (now < target) {
            val step = if (target - now > 1) 1 else target - now
            manager.setStreamVolume(AudioManager.STREAM_MUSIC, (now + step).coerceAtMost(max), 0)
          }
        } catch (_: Exception) {
          // The phone locks the stream. In-app gain still stays at max.
        }
      }
      if (activeAlarm != null) handler.postDelayed(this, 700)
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
    // Pause and resume come from the ring screen's 2-minute sound pause.
    if (intent?.action == ACTION_PAUSE) {
      val ringing = store.ringing()
      if (activeAlarm == null && ringing != null) {
        activeAlarm = store.find(ringing.optString("id"))
      }
      releasePlayer()
      return START_NOT_STICKY
    }
    if (intent?.action == ACTION_RESUME) {
      val alarm = activeAlarm
        ?: store.find(store.ringing()?.optString("id") ?: "")
      if (alarm != null) {
        activeAlarm = alarm
        startAudio(alarm)
      }
      return START_NOT_STICKY
    }
    // A Wake-up Check ring starts its own full-screen service with a looping
    // sound, then stays loud until the quote is typed.
    val wakeId = intent?.getStringExtra("wakeCheckId")
    if (!wakeId.isNullOrEmpty()) {
      val ringing = store.ringing()
      if (ringing != null && ringing.optString("id") == wakeCheckKey(wakeId)) {
        val startedAt = ringing.optLong("startedAt", 0L)
        if (System.currentTimeMillis() - startedAt < 10_000L) return START_NOT_STICKY
      }
      val check = store.findWakeCheck(wakeId)
      if (check == null) {
        store.clearRinging()
        stopSelf()
        return START_NOT_STICKY
      }
      store.clearTrigger(wakeCheckKey(wakeId))
      AlarmFallbackNotifier.cancel(this)
      startRinging(check.toRingAlarm(), false, wakeId)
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
    AlarmFallbackNotifier.cancel(this)
    startRinging(alarm, fromSnooze, null)
    return START_NOT_STICKY
  }

  private fun startRinging(alarm: NativeAlarm, fromSnooze: Boolean, wakeCheckId: String?) {
    // A second alarm replaces the first sound, never mixes with it.
    AlarmFallbackNotifier.cancel(this)
    releasePlayer()
    activeAlarm = alarm
    ringMinutes = alarm.ringMinutes.coerceIn(1, 60)
    elapsed = 0.0
    extraLoud = alarm.extraLoud
    store.setRinging(alarm, System.currentTimeMillis(), fromSnooze)
    store.setLastScheduledAt(System.currentTimeMillis())

    startForeground(NOTIFICATION_ID, buildNotification(alarm))
    acquireWakeLock()
    acquireScreenLock()
    // The keys are only delivered while this app is in front. Turning the
    // guard on here means the ring screen is protected even before it mounts.
    VolumeKeyGuard.active = true
    startAudio(alarm)
    if (alarm.vibrate) startVibration()
    // Path 1: the full-screen intent on the notice (needs the permission on
    // Android 14+). Path 2: a direct activity start, which works when the app
    // has "Display over other apps". Path 3: the app polls the ring state.
    val activityStarted = openRingActivity(alarm)
    logRing(alarm, wakeCheckId, activityStarted, false)

    handler.removeCallbacks(stopRunnable)
    handler.postDelayed(stopRunnable, ringMinutes * 60_000L)
  }

  /** Save one line of evidence for the Reliability page. */
  private fun logRing(
    alarm: NativeAlarm,
    wakeCheckId: String?,
    activityStarted: Boolean,
    serviceStartBlocked: Boolean
  ) {
    try {
      val json = org.json.JSONObject()
      json.put("at", System.currentTimeMillis())
      json.put("id", alarm.id)
      json.put("kind", if (wakeCheckId != null) "wake-check" else "alarm")
      json.put("fullScreenAllowed", fullScreenAllowed())
      json.put("fullScreenIntent", alarm.fullScreen)
      json.put("activityStarted", activityStarted)
      json.put("serviceStartBlocked", serviceStartBlocked)
      json.put("sdk", Build.VERSION.SDK_INT)
      store.addRingLog(json)
    } catch (_: Exception) {
      // The log is evidence only. It never blocks the ring.
    }
  }

  private fun fullScreenAllowed(): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) return true
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      ?: return false
    return manager.canUseFullScreenIntent()
  }

  private fun startAudio(alarm: NativeAlarm) {
    val manager = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    // ReWakey always rings on the media stream. The phone alarm and ringtone
    // streams are never used, so the media slider is the only control.
    val stream = AudioManager.STREAM_MUSIC
    requestFocus(manager, alarm)
    // Save the real media level once, then climb to max and hold it there.
    // This runs for every alarm; the old opt-in switch is no longer needed.
    if (manager != null) {
      try {
        if (store.originalAlarmVolume() < 0) {
          store.setOriginalAlarmVolume(manager.getStreamVolume(stream))
          boostStream = stream
        }
        boostedVolume = true
        // No instant jump: the hold tick below climbs one step at a time.
      } catch (_: Exception) {
        // Some phones lock the stream. In-app gain still works.
      }
    }
    handler.post(volumeHoldRunnable)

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

  /**
   * Opens the ring screen directly when the full-screen intent is not allowed.
   * Android may refuse a background activity start; the notification still
   * works, so a failure here is silent and harmless.
   */
  private fun openRingActivity(alarm: NativeAlarm): Boolean {
    // The full-screen notification is the main path. As a second path, try to
    // open the ring screen directly. Some phones allow this for an alarm
    // service even when the system hides the full-screen notification; others
    // block it, so a failure here is silent. The notification still shows.
    val open = ringIntent(alarm)
    return try {
      startActivity(open)
      true
    } catch (_: Exception) {
      false
    }
  }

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

  /**
   * The channel is recreated on every start. A channel made by an older build
   * could sit at a lower importance, and Android never raises an importance
   * after creation, so the new id starts clean at HIGH.
   */
  private fun ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
    val existing = manager.getNotificationChannel(CHANNEL_ID)
    if (existing != null && existing.importance >= NotificationManager.IMPORTANCE_HIGH) return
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

  private fun ringIntent(alarm: NativeAlarm): Intent {
    val wakeId = if (alarm.id.startsWith("wake:")) alarm.id.removePrefix("wake:") else null
    val uri = if (wakeId != null) {
      "rewakey://wake-check/" + Uri.encode(wakeId)
    } else {
      "rewakey://alarm/" + Uri.encode(alarm.id)
    }
    return Intent(Intent.ACTION_VIEW, Uri.parse(uri)).apply {
      setPackage(packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
      addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
      addFlags(Intent.FLAG_ACTIVITY_NO_USER_ACTION)
      putExtra("restuderRinging", alarm.id)
      if (wakeId != null) putExtra("wakeCheckId", wakeId)
    }
  }

  private fun buildNotification(alarm: NativeAlarm): Notification {
    // The alarm opens the app through its own scheme, so the ring screen shows
    // at once even when the app was closed. The extra is a fallback for a phone
    // that drops the data URI. A per-alarm request code keeps two alarms apart.
    val open = ringIntent(alarm)
    val openFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    val openIntent = PendingIntent.getActivity(
      this,
      NOTIFICATION_ID xor AlarmScheduler.requestCode(alarm.id),
      open,
      openFlags
    )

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

    val isWake = alarm.id.startsWith("wake:")
    val time = AlarmScheduler.humanTime(alarm.hour, alarm.minute)
    val title = if (isWake) "Wake-up Check" else if (alarm.label.isNotEmpty()) "${alarm.label} · $time" else "Alarm · $time"
    val mission = if (isWake) "Type the quote to finish. The sound stays on until you do." else if (alarm.mission.isNotEmpty()) "Mission: ${alarm.mission}" else "Open ReWakey to stop the alarm"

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
      // Start the notice at once. Without this, Android 12+ can delay the
      // foreground-service notice (and its full-screen intent) by 10 seconds.
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      // Always true: an alarm or check must open over the lock screen.
      .setFullScreenIntent(openIntent, true)

    if (!isWake && alarm.snoozeLimit > 0) {
      builder.addAction(
        android.R.drawable.ic_popup_reminder,
        "Snooze ${alarm.snoozeMin} min",
        snooze
      )
    }
    builder.addAction(
      android.R.drawable.ic_menu_view,
      if (isWake) "Open Wake-up Check" else "Open alarm",
      openIntent
    )
    return builder.build()
  }

  /** Stops the sound, the vibration and the notice, and clears the ring state. */
  private fun stopAlarm(id: String?) {
    handler.removeCallbacksAndMessages(null)
    VolumeKeyGuard.active = false
    releasePlayer()
    stopVibration()
    store.clearRinging()
    releaseWakeLock()
    releaseScreenLock()
    abandonFocus()
    restoreVolume()
    try {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } catch (_: Exception) {
      // The service already left the foreground.
    }
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
    manager?.cancel(NOTIFICATION_ID)
    AlarmFallbackNotifier.cancel(this)
    if (id != null && id.startsWith("wake:")) {
      store.removeWakeCheck(id.removePrefix("wake:"))
      store.clearTrigger(id)
    }
    activeAlarm = null
    stopSelf()
    if (id != null && !id.startsWith("wake:")) store.setSnoozeCount(id, 0)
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

  /**
   * Wakes the display and keeps it on while the alarm rings. The ring screen
   * runs inside this window, so a timed-out lock leaves the user on a blank
   * screen with no way to stop the sound.
   */
  private fun acquireScreenLock() {
    if (screenLock?.isHeld == true) return
    val power = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
    screenLock = power.newWakeLock(
      PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
        PowerManager.ACQUIRE_CAUSES_WAKEUP or
        PowerManager.ON_AFTER_RELEASE,
      "ReWakeyAlarm:screen"
    ).apply {
      setReferenceCounted(false)
      try {
        acquire(ringMinutes * 60_000L + 60_000L)
      } catch (_: Exception) {
        // The full-screen intent still turns the screen on when allowed.
      }
    }
  }

  private fun releaseScreenLock() {
    val lock = screenLock ?: return
    screenLock = null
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
    releaseScreenLock()
    VolumeKeyGuard.active = false
    abandonFocus()
    restoreVolume()
    super.onDestroy()
  }

  companion object {
    // A new id: an older channel could not be raised to HIGH after it existed.
    const val CHANNEL_ID = "restuder_alarm_ring_v3"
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
        // Android may block a background service start on Android 12+ when the
        // alarm was not exact (so it is not exempt). Post a loud alarm notice
        // with a full-screen intent from the receiver instead. The alarm still
        // reaches the user, and a tap opens the ring screen.
        AlarmFallbackNotifier.post(context, alarmId)
      }
    }

    /** Start the ring service for a Wake-up Check at its exact time. */
    fun ringWakeCheck(context: Context, checkId: String) {
      val intent = Intent(context, AlarmService::class.java).apply {
        putExtra("wakeCheckId", checkId)
      }
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          context.startForegroundService(intent)
        } else {
          context.startService(intent)
        }
      } catch (_: Exception) {
        val store = AlarmStore(context)
        try {
          val json = org.json.JSONObject()
          json.put("at", System.currentTimeMillis())
          json.put("id", wakeCheckKey(checkId))
          json.put("kind", "wake-check")
          json.put("fullScreenAllowed", false)
          json.put("fullScreenIntent", true)
          json.put("activityStarted", false)
          json.put("serviceStartBlocked", true)
          json.put("sdk", Build.VERSION.SDK_INT)
          store.addRingLog(json)
        } catch (_: Exception) {
          // Log only.
        }
        AlarmFallbackNotifier.postWakeCheck(context, checkId)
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
    const val ACTION_PAUSE = "expo.modules.restuderalarm.PAUSE"
    const val ACTION_RESUME = "expo.modules.restuderalarm.RESUME"

    /** Pause or resume the sound of the alarm that is ringing now. */
    fun setPaused(context: Context, alarmId: String?, paused: Boolean) {
      val intent = Intent(context, AlarmService::class.java).apply {
        action = if (paused) ACTION_PAUSE else ACTION_RESUME
        putExtra("alarmId", alarmId)
      }
      try {
        // A plain service start: the service is already in the foreground.
        context.startService(intent)
      } catch (_: Exception) {
        // The service is gone. There is nothing to pause.
      }
    }
  }
}

/**
 * Last-resort alarm notice. Used only when Android blocks the ring service
 * start (for example a background start that is not exempt). The notice is a
 * loud alarm channel with a full-screen intent, so the alarm still reaches the
 * user and a tap opens the ring screen.
 */
object AlarmFallbackNotifier {
  const val CHANNEL_ID = "restuder_alarm_fallback_v1"
  const val NOTIFICATION_ID = 9103

  fun post(context: Context, alarmId: String) {
    try {
      val store = AlarmStore(context)
      val alarm = store.find(alarmId) ?: return
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val existing = manager.getNotificationChannel(CHANNEL_ID)
        if (existing == null) {
          val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
          val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
          val channel = NotificationChannel(
            CHANNEL_ID,
            "Alarm fallback",
            NotificationManager.IMPORTANCE_HIGH
          ).apply {
            description = "Alarm alert when Android blocks the ring service."
            setSound(sound, attrs)
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 500, 350, 500, 350)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setBypassDnd(true)
          }
          manager.createNotificationChannel(channel)
        }
      }
      val open = Intent(Intent.ACTION_VIEW, Uri.parse("rewakey://alarm/" + Uri.encode(alarmId))).apply {
        setPackage(context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
        addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      val openIntent = PendingIntent.getActivity(
        context,
        NOTIFICATION_ID xor AlarmScheduler.requestCode(alarmId),
        open,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      val time = AlarmScheduler.humanTime(alarm.hour, alarm.minute)
      val title = if (alarm.label.isNotEmpty()) "${alarm.label} · $time" else "Alarm · $time"
      val notification = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle(title)
        .setContentText("Tap to open the alarm. Finish the mission to stop it.")
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setOngoing(true)
        .setAutoCancel(false)
        .setContentIntent(openIntent)
        .setFullScreenIntent(openIntent, true)
        .build()
      manager.notify(NOTIFICATION_ID, notification)
    } catch (_: Exception) {
      // Nothing else can alert. The scheduled alarm stays in the diagnostic log.
    }
  }

  /** Fallback for a Wake-up Check when Android blocks the ring service. */
  fun postWakeCheck(context: Context, checkId: String) {
    try {
      val store = AlarmStore(context)
      val check = store.findWakeCheck(checkId) ?: return
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
          val sound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
          val channel = NotificationChannel(
            CHANNEL_ID,
            "Alarm fallback",
            NotificationManager.IMPORTANCE_HIGH
          ).apply {
            description = "Alarm alert when Android blocks the ring service."
            setSound(sound, null)
            enableVibration(true)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            setBypassDnd(true)
          }
          manager.createNotificationChannel(channel)
        }
      }
      val open = Intent(Intent.ACTION_VIEW, Uri.parse("rewakey://wake-check/" + Uri.encode(checkId))).apply {
        setPackage(context.packageName)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
        addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
      }
      val openIntent = PendingIntent.getActivity(
        context,
        NOTIFICATION_ID xor AlarmScheduler.requestCode(wakeCheckKey(checkId)),
        open,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      val notification = NotificationCompat.Builder(context, CHANNEL_ID)
        .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
        .setContentTitle("Wake-up Check")
        .setContentText("Tap and type the quote to finish.")
        .setPriority(NotificationCompat.PRIORITY_MAX)
        .setCategory(NotificationCompat.CATEGORY_ALARM)
        .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
        .setOngoing(true)
        .setAutoCancel(false)
        .setContentIntent(openIntent)
        .setFullScreenIntent(openIntent, true)
        .build()
      manager.notify(NOTIFICATION_ID + 1, notification)
    } catch (_: Exception) {
      // Nothing else can alert.
    }
  }

  fun cancel(context: Context) {
    try {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      manager?.cancel(NOTIFICATION_ID)
      manager?.cancel(NOTIFICATION_ID + 1)
    } catch (_: Exception) {
      // Already gone.
    }
  }
}

/** Receives the exact alarm from AlarmManager and starts the ring service. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra("alarmId") ?: return
    val store = AlarmStore(context)
    // Never ring before the exact saved time. If the phone sends the alarm
    // early (clock change, OEM quirk), put it back and wait.
    val expected = store.triggers()[id] ?: 0L
    val now = System.currentTimeMillis()
    if (expected > now + 500L) {
      val alarm = store.find(id)
      if (alarm != null) AlarmScheduler.schedule(context, alarm, expected, store)
      return
    }
    // A duplicate broadcast while this alarm is already ringing is ignored.
    val ringing = store.ringing()
    if (ringing != null && ringing.optString("id") == id) {
      val startedAt = ringing.optLong("startedAt", 0L)
      if (now - startedAt < 10_000L) return
    }
    AlarmService.ring(context, id, false)
  }
}

/** Receives the exact Wake-up Check alarm and starts the ring service. */
class WakeCheckReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val id = intent.getStringExtra("checkId") ?: return
    val store = AlarmStore(context)
    val check = store.findWakeCheck(id) ?: return
    val now = System.currentTimeMillis()
    // Never ring a check early. Put it back for its exact time.
    if (check.at > now + 500L) {
      AlarmScheduler.scheduleWakeCheck(context, check, store)
      return
    }
    store.clearTrigger(wakeCheckKey(id))
    AlarmService.ringWakeCheck(context, id)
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
    val store = AlarmStore(context)
    AlarmEngine.restoreAll(context)
    try {
      AlarmScheduler.rescheduleWakeChecks(context, store)
    } catch (error: Exception) {
      store.setLastError(error.message ?: "Could not restore Wake-up Checks.")
    }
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
