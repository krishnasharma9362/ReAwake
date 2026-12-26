> **Historical document.** This build log stops at version 1.7.0. It is superseded by `README.md` and `HANDOVER.md`. Do not use its APK links as current artefacts.

# Android build

The app is an Expo project. Expo Build makes the APK in the cloud, so no Android
Studio is needed on your computer.

## One-time setup

1. Make a free account at https://expo.dev.
2. Open **Account settings → Access tokens → Create token**.
3. Put the token in Freebuff under **Settings → Project settings → Secrets** as
   `EXPO_TOKEN`.
4. Tell me it is saved. I run the build and give you the download link.

## Last build

- Version 1.7.0 (versionCode 9).
- APK: https://expo.dev/artifacts/eas/_KYYkbGbFyaJ5n-OIr7zNLB2Eb3iL4P66ioAkp0X8Cs.apk
- Copy in this repo: `restuder-build/restuder-alarm-1.7.0.apk`
- Build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/0517ed82-ba0f-4061-bc3f-5e794bc8f09f
- Checked: zip is complete, signed (v2), package `com.restuder.alarm`, 1.7.0, code 9, minSdk 24.

### Earlier

- Version 1.6.0 (versionCode 8).
- APK: https://expo.dev/artifacts/eas/ecYprF9f_gBwOSqw-R7AQl3jD9FTWfPo-MTYd4rluhw.apk
- Copy in this repo: `restuder-build/restuder-alarm-1.6.0.apk`
- Build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/c93ef870-9c73-4df1-b899-de126a8ed8cd
- Checked: zip is complete, signed (v2), package `com.restuder.alarm`, minSdk 24.

### Earlier builds

- 1.5.1 APK: https://expo.dev/artifacts/eas/7g7_4oh9mAfA7CosGwtey4kADCRSd_webUuI9B7zbfQ.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/2657884a-4280-4241-b168-fe1f85c14bfb)

- 1.5.0 APK: https://expo.dev/artifacts/eas/xhbPuM_bYF96LWpZMENuIfSraDwNyBpso0OJsZ6Alsw.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/4ec01f43-667b-4da9-8f56-37a7a187f0a5)

- 1.4.0 APK: https://expo.dev/artifacts/eas/lfcr5pPp49uPbPs5pW0eKRsiHY_xxTEx6Qs0V748OnU.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/73d092ba-0b3f-4ebd-95df-f76168b159ce)

- 1.3.0 APK: https://expo.dev/artifacts/eas/n6O0b1jYXQkUHmZNc0DcvC1Qmc_ye2RT5rGZDh5Tw0M.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/5891e3cf-63f6-4ad2-8426-51a393c992a6)

- 1.2.0 APK: https://expo.dev/artifacts/eas/MPbaJTt5OKNHeGlmX5LPOAp5JAXHLo2rnaBEXNRWhsc.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/d82f4fd8-bdd4-4242-9003-a750ff8e5134)

- 1.1.0 APK: https://expo.dev/artifacts/eas/M_Q0ArdXuTVxfSflXJCS2-ew9iWxq5x7mLvVmO0WVNs.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/4cc93c41-7492-41fe-ae6c-50d69ce3321b)

#### 1.0.0

- APK: https://expo.dev/artifacts/eas/pimCF3Bu-oYw7ROq3gE7KX4btkLxus_jU2oOr0UyPMo.apk
- Build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/e6e08133-7d43-40b8-a653-73754d675f0c

## What changed in 1.7.0

- The focus timer now sits in the phone notification panel while it runs. Close the app and the
  "Focus timer · ends 15:40" notice stays there. Pause the timer and the notice says "paused".
  Stop it and the notice goes away. The notice makes no sound, so it is not an alarm.
- Music follows the timer. Pick a track in the Timer screen and turn on "Music with timer". The
  music starts when the timer starts, stops on pause, starts again on resume, and stops at the end.
  Music no longer plays on the setup screen.
- The timetable is a real screen now: a "Next class" card with the time, room and how long until it
  starts; a day strip with the class count; a "now" line in today's list; free gaps of an hour or
  more; a copy action that moves a whole day to another day; a week board with a bar for each day
  and small stats; quick subject chips; and a colour rail on each class.
- Version 1.7.0 (versionCode 9).

### Limits in this build

- A full-screen alarm over the lock screen, a block on the Home button, uninstall protection and
  a real reels blocker need native Android code. They are not in this build.
- The leaderboard is on this phone only. A board with other people needs a server.
- The panel notice cannot show a live countdown while the app is closed. It shows the end time.

## What changed in 1.6.0

- Music now plays from the full-screen running timer. Tap "♪ Music", pick a group and a track,
  and play or pause without leaving the timer.
- The focus timer keeps counting with the app closed. A phone alert rings when the time is up.
- A closed app rings the alarm as a loud alert that repeats for about seven minutes. Tap the
  alert and the full alarm screen opens with the missions.
- Back is blocked while an alarm rings.
- Two new physical missions: Walk It (step counter) and Scream It (microphone). The alarm sound
  pauses during the shout mission, so the mic hears the user.
- New Settings links: Help & FAQ with email support and feedback, and About Restuder with the
  story and a review inbox.
- Leaderboard for the last seven days, built from real wake-ups and focus minutes.
- The ring screen is full screen and hides the status bar.

### Limits in this build

- A full-screen alarm over the lock screen, a block on the Home button, uninstall protection and
  a real reels blocker need native Android code. They are not in this build.
- The leaderboard is on this phone only. A board with other people needs a server.

## What changed in 1.5.0

- The first-run walkthrough now picks the mission you tap. Before, it opened the text and
  kept Math Sprint. Now the pop-up has a "Use this mission" button.
- Every mission has a short looping demo. It plays by itself in the mission pop-up, in the
  alarm editor and in the walkthrough, so you see the game, not only words.
- The 50 wake-up quotes are longer: 10 to 15 words each, so the check takes real effort.
- Music now sits in the same card as the timer looks, under a big "Music" button. Play and
  pause, four groups, PRO locks.
- Premium look pass: glassy card tops, deeper shadows, larger screen titles, a rounded
  highlight on the active tab, and a two-part Look / Music switcher.

## What changed in 1.4.0

- Music sits under the timer, next to the timer looks. Four calm groups, 20 tracks, one free
  track in each group. Play and pause work under a focus timer.
- Only three missions show in the alarm editor. One tap opens the full list of 15.
- Tapping a mission shows a pop-up: what it is and how to play it, then Add or Remove.
- The wake-up check asks you to type a quote, not to play the alarm missions. 50 short
  motivating lines. When the check turns on, a picker opens and you choose the line.
- Morning report is now useful: today status, streak, best streak, plan met, 7 days with
  wake times, week over week change, average and earliest time, most used mission, and a
  next step list.
- One sign-in field for email or phone. A letter starts email mode, a digit starts phone
  mode and the keyboard changes. The test code 101 is typed in the same field.
- The Pro screen is a Free and Pro comparison table, with plans at ₹149 a month and
  ₹1,499 a year (₹289 saved).
- Sound preview no longer stops after a second: each new preview clears the old stop timer.

## What changed in 1.3.0

- No seconds anywhere. The timer wheels and the typing pad pick hours and minutes only.
- The running timer fits its text inside the ring. One "Theme" button opens the full look
  list, so all six looks are in one place, on the timer screen too.
- 20 new calm music tracks in four groups: Lo-fi, Soft, Nature and Study. One track in each
  group is free; the other 16 need Pro. Sound groups open one at a time.
- Light theme added: Ivory (warm paper and bronze). Midnight, Ember and Aurora stay.
- Sign-in screen: Google (demo in this build), email and phone shown as coming soon, and the
  test code 101. The terms box must be ticked before any sign-in works.
- Terms & Conditions page, linked from sign-in and from the bottom of Settings.
- First-run walkthrough: time, repeat, mission, music, then set the alarm.
- Smaller interface: mission and sound options are small chips, tighter cards and rows.
- The bottom tab bar keeps clear of the phone navigation bar.

## What changed in 1.2.0

- New premium colour set. Daylight is gone. The three themes are Midnight (deep ink and
  mint), Ember (warm charcoal and copper) and Aurora (night violet, teal and rose).
- The timer is one panel: the big time, the wheels, the presets and the method live in
  one card. Tap the time to type it. The wheels scroll with no nested-scroll fight.
- Focus methods: Pomodoro 25/5, 52/17, Ultradian 90, Study 45 and Deep 120. Classic is
  free; the rest need Pro. Focus and break blocks advance on their own.
- Full-screen timer: while a timer runs, the app shows only the timer. Five timer looks
  (Ink is free, four are Pro), 60-tick progress ring, pause, end and theme swap.
- Every time wheel opens its typing pad when you tap the time itself.
- Gradient buttons, soft glows, fade-in and press animations, a bigger clock, cleaner
  alarm cards and smaller text in lists.
- The class editor is a bottom sheet with a height limit, so the header stays in view.

## What changed in 1.1.0

- Themes work with every screen: the Pro page and the mission panel use readable colours in
  Midnight, Daylight and Aurora.
- 30 bundled sounds in 4 groups (Alarms, Trending, Memes, Calm), plus sounds from your own phone.
- Mission and sound lists start with 4 rows and open with the arrow.
- Wheel pickers with a type-in option for the alarm time, the timer and the timetable.
- School timetable with a reminder before each class.
- Smaller text, buttons and cards across the app.
- Math mission shows the sum and has a number pad. New "Loud mode" keeps full volume.

Sounds are generated by `node scripts/make-sounds.mjs`.
The 20 calm music tracks are generated by `node scripts/make-music.mjs`.

## Build commands

```bash
cd restuder
EAS_NO_VCS=1 npx eas-cli@latest build --platform android --profile preview
```

`EAS_NO_VCS=1` is needed here, because the folder has files that are not in a
commit yet.

`preview` makes an APK. `production` makes an `.aab` for Google Play.

## Install on the phone

1. Open the build link on the phone, or scan the QR code in the terminal.
2. Allow "Install unknown apps" for the browser when Android asks.
3. Open the APK and install.

## What to test on the phone

- **Sounds:** Settings → *Ring now*. Then Alarms → edit an alarm → pick each
  sound. The phone must be off silent mode for the full test.
- **Shake mission:** make an alarm with only the *Shake* mission, then
  Settings → *Ring now* does not use it; use a real alarm 2 minutes ahead.
- **Background reminder:** Settings → *Send test reminder*, then close the app
  or lock the phone. The reminder uses the bundled siren sound. Android may also
  need **Alarms & reminders** permission: Settings → Apps → Restuder Alarm →
  Alarms & reminders → Allow.

## Notes

- The in-app alarm needs the app open. The notification is the backup for a
  closed app.
- AGENTS.md rules apply: do not edit `android/` by hand. Set native options in
  `app.json` and config plugins.
