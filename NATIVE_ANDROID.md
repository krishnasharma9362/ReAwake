# Native Android architecture

## Overview

The alarm does not depend on JavaScript. Android holds the schedule and rings the alarm in a foreground service. The JS layer only hands over the alarm table and shows the mission screen.

Main source:

- `modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/AlarmCore.kt`
- `modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/AlarmService.kt`
- `modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/RestuderAlarmModule.kt`
- `modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/VolumeKeyGuard.kt`
- `modules/restuder-alarm/android/src/main/AndroidManifest.xml`
- `plugins/withAlarmActivity.js`
- `android/app/src/main/AndroidManifest.xml`

## Data model

`NativeAlarm` is a Kotlin data class. It holds:

- id, hour, minute, repeat days, label
- sound id and optional `soundUri`
- stable mission ids and a mission label
- snooze minutes and limit
- ramp, start volume, ramp seconds, max volume
- vibrate, full screen, ring minutes
- enabled, boost system volume, audio mode

`AlarmStore` saves the whole list as JSON in `SharedPreferences` under `restuder_alarm_engine`. It also stores the last schedule time, last error, trigger table, current ringing alarm, snooze count and the original volume.

## Scheduling

`AlarmScheduler`:

1. Builds a `PendingIntent` for `AlarmReceiver` with a unique request code (`id.hashCode()`).
2. Uses `AlarmManager.setAlarmClock()` when exact alarms are allowed. It falls back to `setExactAndAllowWhileIdle()` if no launch intent exists.
3. Uses `setAndAllowWhileIdle()` when exact access is missing, and records a visible error.
4. Saves each trigger time in the store for the diagnostics screen.
5. `rescheduleAll()` cancels all alarms, then schedules every enabled alarm. It runs on sync, boot, clock change, timezone change and app update.

One-time alarms (`days` empty) fire once. After dismiss, `AlarmEngine.dismiss()` disables them. Repeating alarms are scheduled again for the next matching day.

## Ring path

1. `AlarmManager` fires `AlarmReceiver`.
2. `AlarmReceiver` calls `AlarmService.ring(context, id, false)`.
3. `AlarmService` runs as a foreground service (`mediaPlayback` type), starts a high-importance notification, acquires a partial wake lock, and plays the sound with `MediaPlayer`.
4. The notification has a full-screen intent when `ringFullScreen` is on. It opens `reawake://alarm/<id>`.
5. JS polls `nativeRinging()` every 3 seconds and also listens for the deep link. It opens the `Ringing` screen.
6. After the missions, JS calls `stopAlarm`. `AlarmEngine.dismiss()` stops the service, clears the ring state, disables a one-time alarm or schedules the next repeat.

The service is `START_NOT_STICKY`. Android may kill it; the notification and alarm schedule remain the safety net.

## Audio

- **Media stream only.** `AudioAttributes.USAGE_MEDIA` and `STREAM_MUSIC`. The alarm and ringtone streams are not used.
- Audio focus is requested as `AUDIOFOCUS_GAIN_TRANSIENT`.
- Bundled sound: `assets/sounds/<id>.wav` is copied to `res/raw/<id>.wav` at build time. The service looks up `res/raw` by lower-case id.
- Custom sound: only `file://` URIs are accepted by `createFromUri()`. Other URI schemes fall back to the bundled sound.
- Fallback: system alarm ringtone, then notification ringtone.
- The player loops for the full ring duration.
- **Extreme Wake:** if `ramp` is true, volume starts at `startVolume` and moves to `maxVolume` over `rampSeconds` with a smooth curve. `boostSystemVolume` raises the media stream once, then restores it when the ring stops.
- Vibration uses a repeating waveform when `vibrate` is on.
- Volume-down and mute are blocked only while `MainActivity` is in front, through `VolumeKeyGuard` and the `onKeyDown` override. Volume up is never blocked. Android gives no app a way to keep keys after it loses the screen.

## Receivers and services

| Component | Role |
| --- | --- |
| `AlarmReceiver` | Receives the exact alarm broadcast and starts the ring service |
| `AlarmActionReceiver` | Handles the notification "Snooze" action |
| `BootReceiver` | Reschedules on `BOOT_COMPLETED`, `MY_PACKAGE_REPLACED`, `TIME_SET`, `TIMEZONE_CHANGED`, exact-alarm permission change |
| `AlarmService` | Foreground service that plays sound, vibration and the notification |
| `ReAwakeAlarmModule` | Expo module bridge (sync, stop, snooze, status, test, volume, settings, immersive) |

## Permissions

Declared in `app.json` and the module manifest:

- `WAKE_LOCK`
- `VIBRATE`
- `RECEIVE_BOOT_COMPLETED`
- `SCHEDULE_EXACT_ALARM`
- `USE_EXACT_ALARM`
- `USE_FULL_SCREEN_INTENT`
- `POST_NOTIFICATIONS`
- `FOREGROUND_SERVICE`
- `FOREGROUND_SERVICE_MEDIA_PLAYBACK`
- `MODIFY_AUDIO_SETTINGS`
- `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`
- `RECORD_AUDIO` (scream mission)
- `ACTIVITY_RECOGNITION` (walk mission)
- `HIGH_SAMPLING_RATE_SENSORS` (shake mission)
- `VIBRATE`

## Lock screen and full screen

`plugins/withAlarmActivity.js` sets on the main activity:

- `android:launchMode="singleTask"`
- `android:showWhenLocked="true"`
- `android:turnScreenOn="true"`

It also inserts the `onKeyDown` override into `MainActivity.kt`. This file is generated by prebuild; the plugin must stay in `app.json` or the override is lost.

## Reboot and recovery

`BootReceiver` calls `AlarmEngine.restoreAll()`, which calls `AlarmScheduler.rescheduleAll()`. The alarm list is in `SharedPreferences`, so no JS runtime is needed. A phone restart, app update, time change or timezone change rebuilds the schedule.

## Android limitations

- Exact alarm access can be denied. Without it the alarm still fires, but Android may delay it.
- Aggressive OEM battery managers (Xiaomi, Oppo, Vivo, Samsung) can stop background work. The app shows a battery screen, but it cannot override the OEM.
- A standard app cannot block the Home button or prevent uninstall.
- Volume-key blocking works only while the app is the foreground activity.
- Full-screen intent can be denied on Android 14+. The app checks `canUseFullScreenIntent()`.
- Custom sound files can become unreadable if the provider removes them or cache is cleared. The engine falls back to a bundled sound.
- Ring duration is capped by `ringMinutes` (1–60). The service stops itself after that.
- Audio focus is a request, not a guarantee. Another app with higher priority can still take over.
