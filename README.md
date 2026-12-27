# ReWakey 2.3.0

> **Rebrand note:** ReDevelops renamed this app from Restuder Alarm to **ReWakey** at version 2.3.0. The app name, Expo slug, scheme and Android package are now `ReWakey`, `rewakey`, `rewakey://` and `com.redevelops.rewakey`. The historical changelogs (`CHANGES-*.md`, `PROJECT_HANDOFF.md`, `BUILD.md`) and a few internal identifiers still say Restuder. See `REBRAND_2.3.0.md` for the full list.

ReWakey is an Android alarm clock built with Expo and React Native. It does not stop from one tap. The user must finish short wake-up missions (math, memory, typing, movement, shouting) before the alarm stops. It also has a Pomodoro focus timer, sleep sounds, a school timetable, XP and achievements, four themes, and a Pro screen.

## Current version

| Item | Value |
| --- | --- |
| App name | ReWakey |
| Version | 2.3.0 |
| Android versionCode | 15 |
| Package | `com.redevelops.rewakey` |
| Expo SDK | 58 |
| React Native | 0.88.2 |
| React | 19.3.0 |

## Architecture

- **No router library.** `App.tsx` is one shell with a `tab` state and overlay states (`ring`, `editing`, `proOpen`, `activeCheck`). Screens receive props and callbacks.
- **One store.** `src/store.tsx` uses React context + `AsyncStorage`. The saved key is `restuder.state.v4`. Older keys `v1`–`v3` are read as a fallback.
- **One Pro truth.** `src/lib/entitlements.ts` owns the entitlement. `src/lib/premium.ts` `isPro()` reads it. Test, promo and purchase sources are separate.
- **Native alarm engine.** `modules/restuder-alarm` is a local Expo module with Kotlin code. It schedules real `AlarmManager` alarms, rings in a foreground service, and reschedules on boot. JavaScript is not needed for the alarm to ring.
- **Android folder is generated.** `android/` comes from `npx expo prebuild`. The config plugin `plugins/withAlarmActivity.js` adds the lock-screen flags and the volume-key override. Do not edit `android/` by hand; change `app.json` or the plugin and regenerate.
- **Offline by default.** Alarms, timetable, XP, logs and the local account live on the phone. No backend is required for the alarm features.

## Installation

Requirements:

- Node.js 24.x (built with v24.22.1)
- npm 11.x (built with 11.19.1)
- JDK 17
- Android SDK Platform 36, build-tools 36.0.0, NDK 27.1.12297006 and CMake 3.22.1
- An Android device or emulator for `run:android`

```bash
cd rewakey
npm ci
```

`npm ci` uses `package-lock.json` (lockfileVersion 3, 528 entries) and installs the exact versions.

## Development

```bash
npm start          # Expo dev server
npm run android    # build and run on a connected Android vevice
npm run web        # browser preview (the native alarm engine is not active on web)
```

The web preview is useful for UI work only. The real alarm path needs Android.

## Building

### Cloud build (EAS)

```bash
npx eas-cli@latest build --platform android --profile preview     # APK
npx eas-cli@latest build --platform android --profile production  # AAB
```

`eas.json` defines `preview` as APK and `production` as app bundle. An Expo account and `EXPO_TOKEN` are needed.

### Local Android build

```bash
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk

./gradlew bundleRelease
# AAB: android/app/build/outputs/bundle/release/app-release.aab
```

The generated Gradle project uses the debug signing key for the release build. That is fine for sideload testing, but **not** for Google Play. Add a release keystore and a `signingConfigs.release` block before you publish. See `HANDOVER.md` and `ENVIRONMENT_SETUP.md`.

## Troubleshooting

- **Metro cannot find a module:** run `npm ci` again. Do not mix package managers.
- **Gradle cannot find the SDK:** set `ANDROID_HOME` and `ANDROID_SDK_ROOT`, and make sure Platform 36 and build-tools 36.0.0 are installed.
- **Wrong Java version:** use JDK 17. Newer JDKs may fail the React Native Gradle plugins.
- **Alarm rings late:** allow exact alarms and remove battery limits for the app. The in-app Reliability screen shows the real permission state.
- **Alarm is silent:** media volume must be up. ReWakey rings only on the media stream.
- **Notification does not appear:** allow notifications and the "Alarms & reminders" permission.
- **Test Pro unlock is missing:** this build has `expo.extra.buildChannel = "test"`. A production build must set it to `"production"`.

## Documentation

- `PROJECT_STRUCTURE.md` — folders and file responsibilities
- `FEATURE_INVENTORY.md` — feature checklist and status
- `NATIVE_ANDROID.md` — alarm engine, services, receivers, permissions
- `ENVIRONMENT_SETUP.md` — environment variables and external setup
- `KNOWN_ISSUES.md` — bugs, limits and outstanding work
- `HANDOVER.md` — handover summary and manual steps
- `REBRAND_2.3.0.md` — every rename change and every kept Restuder identifier
- `CHANGES-2.3.0.md` — changes in this version (historical, before the rebrand)

`PROJECT_HANDOFF.md` and `BUILD.md` are older documents. They describe version 1.7.0 and are kept for history only. Use the files above.
