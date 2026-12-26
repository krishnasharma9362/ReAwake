# Rebrand: Restuder Alarm → ReWakey 2.3.0

This file records the controlled rename done for ReDevelops. The app code,
alarm engine, screens, assets and behaviour were not redesigned.

## New identity

| Item | Old | New |
| --- | --- | --- |
| Organisation | — | ReDevelops |
| App name | Restuder Alarm | ReWakey |
| Expo slug | `restuder-alarm` | `rewakey` |
| URL scheme | `restuder://` | `rewakey://` |
| Android package / namespace | `com.restuder.alarm` | `com.redevelops.rewakey` |
| iOS bundle identifier | `com.restuder.alarm` | `com.redevelops.rewakey` |
| Version name | 2.3.0 | 2.3.0 (unchanged) |
| Android versionCode | 15 | 15 (unchanged) |

The version stays at 2.3.0 as requested. Google Play will treat
`com.redevelops.rewakey` as a new app, not an update of `com.restuder.alarm`.

## Signing and publication check (done before the change)

- No Google Play credentials, service account, upload key or `play-store.json`
  exist in the project or in this environment. There is no evidence that the
  app was published.
- The project had no release signing identity. `android/app/build.gradle` used
  `signingConfigs.debug` for release builds in the handover baseline, and the
  earlier 2.3.0 APK was signed with the Android debug key.
- A file `restuder-keystore.jks` exists outside the project folder. Its
  password is not known, it is not referenced by any build file, and it is not
  part of the app source. It was not used, changed or deleted.
- Result: no production signing credential existed, so no credential was
  destroyed or replaced. The release build still uses the debug key. Create a
  new upload keystore for `com.redevelops.rewakey` before the first Play
  upload, and keep it outside the repository.

## Changed files

| File | Change |
| --- | --- |
| `app.json` | `name` = ReWakey, `slug` = rewakey, `scheme` = rewakey, Android package and iOS bundle id = `com.redevelops.rewakey` |
| `package.json`, `package-lock.json` | package name `rewakey` |
| `android/app/build.gradle` | `namespace` and `applicationId` = `com.redevelops.rewakey` |
| `android/settings.gradle` | `rootProject.name` = ReWakey |
| `android/app/src/main/res/values/strings.xml` | launcher label `ReWakey` |
| `android/app/src/main/AndroidManifest.xml` | deep-link scheme `rewakey` |
| `android/app/src/main/java/com/redevelops/rewakey/MainActivity.kt` | moved from `com/restuder/alarm`, package declaration updated, comment updated |
| `android/app/src/main/java/com/redevelops/rewakey/MainApplication.kt` | moved from `com/restuder/alarm`, package declaration updated |
| `modules/restuder-alarm/.../AlarmCore.kt` | alarm deep link and comments now say `rewakey://` / ReWakey |
| `modules/restuder-alarm/.../AlarmService.kt` | notification deep link `rewakey://alarm/<id>`, comments and wake-lock tag updated |
| `modules/restuder-alarm/.../RestuderAlarmModule.kt` | comments updated (class and module name kept) |
| `modules/restuder-alarm/.../VolumeKeyGuard.kt` | comments updated |
| `plugins/withAlarmActivity.js` | comment updated (it still injects the same native call) |
| `App.tsx` | deep-link regex now `rewakey://alarm/<id>`, loading text and notification text say ReWakey |
| `src/screens/*.tsx` | all user-facing Restuder text changed to ReWakey (see list below) |
| `src/lib/*.ts` | notification titles/bodies, Pro text, reliability text, gamification rank name |
| `README.md`, `HANDOVER.md`, `NATIVE_ANDROID.md`, `FEATURE_INVENTORY.md`, `ENVIRONMENT_SETUP.md`, `KNOWN_ISSUES.md`, `PROJECT_STRUCTURE.md` | rebranded, paths and package ids updated |
| `.env.example` | `REWAKEY_*` signing variable names |
| `.easignore` | excludes `*.zip` |
| `scripts/make_sounds.py`, `scripts/make_more_sounds.py` | docstring text only |
| `CHANGES-*.md`, `PROJECT_HANDOFF.md`, `BUILD.md` | historical banner added; body kept unchanged |

### User-facing text changed

- Home, Login and ring screen headers: `RESTUDER ALARM` → `REWAKEY`.
- `Restuder Pro` and `RESTUDER PRO` → `ReWakey Pro` / `REWAKEY PRO`.
- About screen title, story text and review mail subject.
- Settings: version line, account text, battery and exact-alarm help text,
  About link.
- Help screen: FAQ answers, mail subjects, support address.
- Terms screen: product name and support address.
- Sound picker, sleep screen and alarm editor Pro labels.
- Notification titles and bodies (timer running, timer end, test reminder).
- Gamification top rank `Restuder Legend` → `ReWakey Legend`.
- Loading text `Waking up Restuder…` → `Waking up ReWakey…`.
- Placeholder accounts: `test@restuder.app` → `test@rewakey.app`,
  `<phone>@phone.restuder.app` → `<phone>@phone.rewakey.app`,
  default name `Restuder User` → `ReWakey User`.
- Support address `support@restuder.app` → `support@rewakey.app`.

**Action for ReDevelops:** `support@rewakey.app` is a placeholder in the source.
The old address was also a placeholder. Create and monitor a real mailbox, or
change `SUPPORT_EMAIL` in `src/screens/HelpScreen.tsx` and the address in
`src/screens/TermsScreen.tsx`.

## Identifiers kept on purpose (still contain "restuder")

These were not renamed. Each one is read by native code, saved data or Play
Console, so a blind rename could break the alarm engine or user data.

| Identifier | Where | Why it stays |
| --- | --- | --- |
| `expo.modules.restuderalarm` (package, namespace, group) | `modules/restuder-alarm/android/**`, `expo-module.config.json` | Native module identity. The JS bridge, autolinking and the generated `MainActivity` call all use it. It is internal and not shown to users. |
| `RestuderAlarmModule` class, `Name("RestuderAlarm")`, `requireNativeModule("RestuderAlarm")` | native module and `src/lib/alarmEngine.ts` | Must match the Kotlin module name. Renaming it would break the alarm bridge. |
| Module folder and import path `modules/restuder-alarm` | project | Local module path used by imports, scripts and Gradle. |
| `restuder.state.v4` and old keys `v1`–`v3` | `src/store.tsx` | AsyncStorage key. Keeping it preserves saved alarms, settings and logs. |
| `restuder_alarm_engine` | `AlarmCore.kt` SharedPreferences | Native alarm table. Keeping it preserves scheduled alarms. |
| `restuder_alarm_ring` (notification channel id) | `AlarmService.kt` | Existing channel keeps its user settings. |
| `restuder-timer-running` (notification id) | `src/lib/notifications.ts` | Fixed id used to update or cancel the same notification. |
| `restuderRinging` (intent extra) | `AlarmService.kt` | Internal fallback extra. |
| `expo.modules.restuderalarm.RING/STOP/SNOOZE` (broadcast actions) | native module | Internal intent actions. |
| `restuder_pro_monthly`, `restuder_pro_annual`, `restuder_pro_lifetime` | `src/lib/billing.ts` | Play Console product ids. Billing is not configured and there are no existing products. Rename them only together with the Play Console entries. |
| `expo.owner` = `iamdeaths-team`, `expo.extra.eas.projectId` | `app.json` | These point to the existing Expo/EAS account and project. Changing them without the account would break EAS builds. Rename the Expo project in the ReDevelops account, then update both values. |

The EAS project id was kept so existing EAS build history still resolves. The
`slug` is now `rewakey`; if EAS reports a slug mismatch, open the Expo project,
rename its slug to `rewakey`, then run `eas build` again.

## Remaining "Restuder" text

After the rebrand these files still contain the word Restuder, by design:

- `CHANGES-1.7.0.md` … `CHANGES-2.3.0.md`, `PROJECT_HANDOFF.md`, `BUILD.md` —
  historical records, each with a banner at the top.
- The identifiers in the table above.
- This file, and the rebrand notes in `README.md`, `HANDOVER.md` and
  `KNOWN_ISSUES.md`.

No user-facing screen, notification or launcher label contains the old brand.

## Validation result

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | Exit 0 |
| `node scripts/check_content.mjs` | Exit 0: 17 missions, 95 sounds, 8 categories |
| `npx expo config --type public` | Exit 0, new name/slug/scheme/package |
| `npx expo prebuild --platform android --clean` | Exit 0 |
| `npx expo export --platform web` | Exit 0 |
| `./gradlew assembleRelease` | `BUILD SUCCESSFUL` (arm64-v8a, then arm64-v8a + armeabi-v7a + x86_64) |
| APK application id | `com.redevelops.rewakey` |
| APK version / code | 2.3.0 / 15 |
| APK launcher label | `ReWakey` |
| APK deep-link scheme | `rewakey` |
| APK native ABIs | arm64-v8a, armeabi-v7a, x86_64 |
| APK signature | Valid, Android debug certificate |
| Install, launch, alarm ring, reboot reschedule, notifications | **Not tested**: no device or emulator in this environment |

The APK was built with `-Pandroid.enableMinifyInReleaseBuilds=false` because R8 ran out of memory here. The project default is unchanged (`true`).

## Local user data

Changing the Android package gives the app a new data sandbox. Data in the old
`com.restuder.alarm` install (alarms, settings, wake log, XP) is not readable by
`com.redevelops.rewakey`. The storage keys were kept the same, so a future
export/import or a same-package build can still read that data. No automatic
migration is included, because it would need access to the other app's private
files.
