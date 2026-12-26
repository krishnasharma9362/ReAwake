# Restuder Alarm 1.8.0 — what changed

> **Historical document.** This file was written when the app was called Restuder Alarm. ReDevelops renamed it to ReAwake at version 2.3.0. The text below is kept unchanged as a record.

Version 1.8.0 (Android versionCode 10) builds on 1.7.0. No existing feature was removed.
Package id stays `com.restuder.alarm`.

## New features

### Home and navigation
- New home layout: greeting bar, clock hero, next alarm, Morning Launch, quick actions.
- Bottom bar has five places: Home, Sleep, Focus, School, Report.
- Settings opens from the gear on the home screen.
- Level and XP card, daily quests and streak cards sit on the home screen.

### Sleep
- New Sleep screen with offline soundscapes (bundled WAV files).
- Sleep timer: 15, 30, 45 or 60 minutes, or off. The sound stops on its own.
- Guided breathing: 4 s in, 2 s out cycle, one-minute session.

### Morning Launch
- One tap starts a 25-minute focus session (Classic method).
- The launch counts toward a daily quest and a badge.

### Gamification
- XP for wake-ups (20), early wake-ups (+5), focus minutes and badges.
- Levels with titles, from Rookie to Restuder Legend.
- Four daily quests, reset each day. Each pays XP once.
- Ten achievement badges.
- All progress is saved in AsyncStorage under the same state key and survives restarts.
- Old saves load without loss: missing progress fields get defaults.

### Surprise missions
- A random usable mission is picked for each alarm ring when the setting is on.
- Default is on. The switch is in Settings.
- Missions that need a sensor or the microphone are skipped on web.
- The same mission is not shown twice in a row.
- Math Sprint is the fallback when no mission is usable.

## Fixed
- A finished focus timer no longer counts as a wake-up. It adds focus minutes only.
- Notification sync is serialised and de-duplicated: two alarms at the same minute
  share one burst, and every notification has a fixed identifier.
- Test alarm ring opens the ringing screen at once, with sound and a mission.
- Surprise missions cannot pick an unknown or unavailable mission.

## Verified on web build (not on a phone)
- Morning Launch starts a 25:00 focus timer; quest and badge saved.
- Timer end adds 25 focus minutes and XP, and leaves the wake-up log empty.
- Sleep soundscape plays the bundled file; sleep timer counts down.
- Breathing countdown and phase change work.
- Alarm fires at its minute, surprise mission shown, mission solved, wake log and XP saved.
- Report shows level, quests and badges.

## Not verified on a phone
- Closed-app alarm burst timing, notification channels and sound on Android.
- Sleep audio with the screen off.
- Sensor missions (shake, walk, scream) need a real phone.
