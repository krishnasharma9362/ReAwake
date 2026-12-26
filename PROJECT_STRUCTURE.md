# Project structure

Root folder: `reawake/`

```
app.json                  Expo config: name, version, permissions, plugins, build channel
package.json              dependencies and scripts
package-lock.json         exact dependency lock (lockfileVersion 3)
eas.json                  EAS build profiles (preview APK, production AAB)
tsconfig.json             strict TypeScript, extends expo/tsconfig.base
index.ts                  registerRootComponent(App)
App.tsx                   app shell, state machine, alarm/timer effects, overlays
LICENSE                   MIT
AGENTS.md                 instructions for AI coding agents
README.md                 main handover readme
PROJECT_STRUCTURE.md      this file
FEATURE_INVENTORY.md      feature checklist and status
NATIVE_ANDROID.md         native alarm architecture
ENVIRONMENT_SETUP.md      environment variables and external services
KNOWN_ISSUES.md           bugs, limits and outstanding work
HANDOVER.md               handover summary
BUILD.md                  old build log (version 1.7.0, historical)
PROJECT_HANDOFF.md        old handoff (version 1.7.0, historical)
CHANGES-*.md              release notes for each version

assets/                   icons, splash, adaptive icon layers, sound WAV files
  sounds/*.wav            bundled alarm, SFX and calm tracks (generated + committed)
  icon.png, splash-icon.png, favicon.png
  android-icon-*.png

plugins/
  withAlarmActivity.js    Expo config plugin: lock-screen flags, singleTask,
                          showWhenLocked/turnScreenOn, volume-key override

modules/restuder-alarm/   local Expo module (native alarm engine)
  expo-module.config.json
  android/build.gradle
  android/src/main/AndroidManifest.xml
  android/src/main/java/expo/modules/restuderalarm/
    AlarmCore.kt          NativeAlarm model, AlarmStore, AlarmScheduler
    AlarmService.kt       foreground ring service, MediaPlayer, receivers,
                          BootReceiver, AlarmEngine actions
    ReAwakeAlarmModule.kt JS bridge: sync, stop, snooze, status, settings
    VolumeKeyGuard.kt     blocks volume-down/mute while ring screen is in front
  android/src/main/res/raw/*.ogg   native copies of alarm sounds
  src/ReAwakeAlarmModule.ts       typed JS bridge
  src/ReAwakeAlarm.types.ts       bridge payload types

scripts/
  check_content.mjs       verifies mission ids, sound ids and files
  make-sounds.mjs         regenerates WAV alarm/SFX files
  make-music.mjs          regenerates calm music loops
  make_sounds.py, make_more_sounds.py   older Python generators

android/                  generated native project (Expo prebuild)
  build.gradle            root Gradle build
  settings.gradle         Expo autolinking and module includes
  gradle.properties       architectures, Hermes, new arch, memory
  gradle/wrapper/         Gradle 9.4.1 wrapper
  app/build.gradle        app id, version, signing, SDK levels
  app/src/main/AndroidManifest.xml
  app/src/main/java/com/redevelops/reawake/
    MainActivity.kt       React activity + volume-key override
    MainApplication.kt    React Native / Expo application
  app/src/main/res/       icons, splash, notification sounds

src/
  types.ts                all shared types and state shape
  store.tsx               AsyncStorage store, migrations, actions
  theme.ts                themes and ThemeContext

  components/
    ui.tsx                shared UI kit (buttons, cards, chips, headers)
    Wheel.tsx             scrollable time wheel, 12/24-hour, AM/PM, type-in
    MusicPanel.tsx        music picker for the focus timer
    MissionPreview.tsx    animated mission demo
    AlarmToast.tsx        save/schedule result toast
    progress.tsx          progress rings and bars

  games/
    index.tsx             MissionId -> game switch
    shared.tsx            shared game UI
    textGames.tsx         math, typing, scramble, order, memory, spelling
    visualGames.tsx       grid, pattern, reaction, pairs, colour, odd-one-out
    bodyGames.tsx         shake, walk, scream, tap frenzy

  lib/
    alarmEngine.ts        typed wrapper around the native alarm module
    notifications.ts      reminders, class notices, timer notice
    entitlements.ts       central Pro entitlement, promo providers
    billing.ts            billing interface + honest unconfigured Play provider
    premium.ts            isPro and Pro theme gates
    testChannels.ts       build channel and test-only features
    pomodoro.ts           Pomodoro durations and break rules
    sounds.ts             sound catalog, source map, custom sounds
    soundCatalog.ts       sound grouping and metadata
    sound.ts              expo-audio playback wrapper
    pickSound.ts          document picker for custom sounds
    time.ts               time zones, occurrences, ids, date keys
    timerMethods.ts       Classic, Pomodoro, 52/17, Ultradian, Study, Deep
    timerThemes.ts        six full-screen timer looks
    gamification.ts       XP, quests, badges
    quote.ts / quotes.ts  wake-up quotes
    reliability.ts        permission and battery diagnostics
    surprise.ts           random mission selection
    feedback.ts           confirmations and haptics
    version.ts            app version string

  missions/
    catalog.ts            17 missions with stable ids

  screens/
    LoginScreen.tsx       local sign-in / test code
    Onboarding.tsx        first-run walkthrough
    HomeScreen.tsx        alarm list, next alarm, streak
    AlarmEditor.tsx       create/edit alarm, missions, sound, safe area
    TimerScreen.tsx       timer setup and Pomodoro settings
    FocusTimer.tsx        running timer, break button, phase UI
    SleepScreen.tsx       sleep sounds and sleep timer
    TimetableScreen.tsx   school timetable
    InsightsScreen.tsx    wake-up report and charts
    Leaderboard.tsx       local 7-day leaderboard
    SettingsScreen.tsx    all settings and diagnostics
    SettingsExtra.tsx     extra settings sections
    ProModal.tsx          Pro plans, promo code, test unlock, billing state
    SoundPicker.tsx       sound list and preview
    Ringing.tsx           full-screen ringing UI and missions
    WakeCheckOverlay.tsx  quote check after dismissal
    AlarmSetup.tsx        first-run permissions
    HelpScreen.tsx        help and support links
    AboutScreen.tsx       about page
    TermsScreen.tsx       terms
```

## Important flows

- `App.tsx` `Shell` reads `useStore()`. It owns the tab, the ring payload, editing alarm, Pro modal and wake check.
- Alarm save: `AlarmEditor` → `Shell.onSave` → `saveAlarm` → `syncNativeAlarms` → native `AlarmScheduler`.
- Ring: `AlarmManager` → `AlarmReceiver` → `AlarmService` (foreground, audio) → notification / full-screen intent → JS `nativeRinging()` → `Ringing`.
- Mission completion: `Ringing` → `completeRing` → `stopNativeAlarm` → native `AlarmEngine.dismiss` → log, XP, optional wake-up check.
- Pro: `ProModal` → `withEntitlement` → `Settings.entitlement` → `isPro()` → feature gates.
- Timer: `TimerScreen` starts a timestamp; `App.tsx` advances phase on `now`; `FocusTimer` shows the phase; `notifications.ts` mirrors it in the panel.
