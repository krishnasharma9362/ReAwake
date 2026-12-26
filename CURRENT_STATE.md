# ReAwake current state

Prepared: 2026-12-26  
Purpose: handover to another AI for audit and continued building.  
Basis: direct inspection of the current `reawake/` tree and the current APK. No app code was changed for this package.

## Verification labels used here

- **Verified now** — checked during this packaging pass by reading files or inspecting the APK.
- **Recorded, not re-run** — a pass is written in the project history, but this packaging pass did not repeat it.
- **Code only / unverified** — present in source, but not run on Android hardware or an emulator here.
- **Unknown** — no reliable evidence.

No Android device or emulator was available. `adb devices` returned no device and `/dev/kvm` was absent in the earlier validation work. Therefore no install, launch, alarm-ring, reboot, sensor or notification behaviour is confirmed.

## 1. Identity and relationship to Restuder Alarm

ReAwake is the **rebranded continuation of Restuder Alarm**, not a successor project. It is the same source tree and feature set, renamed at version 2.3.0 for organisation ReDevelops. The Android package changed, so Google Play and Android treat it as a new app with a new private data sandbox.

| Item | Current value | Evidence |
| --- | --- | --- |
| App name | ReAwake | `app.json`; APK label |
| Expo slug | `reawake` | `app.json` |
| URL scheme | `reawake` / `reawake://alarm/<id>` | `app.json`, Kotlin, `App.tsx` |
| Android package / namespace | `com.redevelops.reawake` | `app.json`, Gradle, APK |
| iOS bundle identifier | `com.redevelops.reawake` | `app.json` only; no iOS project |
| Version name | 2.3.0 | `app.json`, Gradle, APK |
| Android versionCode | 15 | `app.json`, Gradle, APK |
| Expo owner | `iamdeaths-team` | `app.json`; still the old owner |
| EAS project id | `4cb07db3-7680-47c9-a6f9-6d1731e345c1` | `app.json`; still the old project |

Some internal identifiers intentionally still contain `restuder`, because native code and saved data depend on them. Examples: `expo.modules.restuderalarm`, `RestuderAlarmModule`, `modules/restuder-alarm`, `restuder.state.v4`, `restuder_alarm_engine`, `restuder_alarm_ring`, and the `restuder_pro_*` product ids. The full list is in `REBRAND_2.3.0.md`.

## 2. Changes since v1.7.0, in order

The changelogs give version order but do not give release dates. Dates below are only stated where the file system or build artefact provides evidence; do not read file timestamps as release dates.

1. **1.8.0 — versionCode 10 — date unknown.** New Home layout and five-tab navigation; Sleep screen with soundscapes, sleep timer and breathing; Morning Launch; XP, levels, daily quests and badges; surprise missions; notification de-duplication and fixed IDs. Web checks passed; no phone verification.
2. **1.9.0 — versionCode 11 — date unknown.** UI/UX redesign: new alarm editor and sound picker; Wake-up Check made Pro; rebuilt Settings groups; reliability page; boot/full-screen permissions; default alarm settings. Web checks passed; no phone verification.
3. **2.0.0 — versionCode 12 — date unknown.** Native alarm engine added under `modules/restuder-alarm`: `AlarmManager`, receivers, foreground ring service, reboot/time-change rescheduling, lock-screen activity flags, Extreme Wake, native OGG sounds, diagnostics and permission setup. Package still `com.restuder.alarm`. APK build reported; alarm runtime not tested on a phone.
4. **2.1.0 — versionCode 13 — date unknown.** Battery-limit fix; Settings back stack; top save notice; full-screen deep link; mission-id preservation; Wake-up Check improvements; volume-key guard; sleep autoplay; 95-sound library; Pro theme locks; reliability rebuild. Checks recorded; alarm runtime not tested.
5. **2.2.0 — versionCode 14 — date unknown.** Alarm audio changed to the media stream only; permission setup rebuilt; missions self-check; shorter text; 20 additional calm tracks. APK build reported with the then-current EAS keystore; phone runtime not tested.
6. **2.3.0 — versionCode 15 — app changes before rebrand, date unknown.** Central Pro entitlement; test/promo/purchase sources; billing state machine with Play Billing explicitly unconfigured; break timer and full Pomodoro cycle; timestamp recovery; scrollable time wheels and type-in; safe-area fixes.
7. **2.3.0 rebrand — 2026-12-26.** Restuder Alarm renamed to ReAwake; app name, slug, scheme, Android package, iOS bundle id, launcher label, notifications, user-facing text and docs updated. Internal native module names and storage keys kept. Package became `com.redevelops.reawake`. The release APK was rebuilt on 2026-12-26; see section 7.

## 3. Current status

### Verified now

| Item | Result |
| --- | --- |
| APK exists | `reawake-build/reawake-2.3.0.apk`, 91,157,558 bytes, 2026-12-26 14:48:28 UTC |
| APK package | `com.redevelops.reawake` |
| APK version | 2.3.0, versionCode 15 |
| APK SDK range | minSdk 24, targetSdk 36, compiled with SDK 37 |
| APK native ABIs | arm64-v8a, armeabi-v7a, x86_64 |
| APK archive | `unzip -t` reports no errors |
| APK signature | Valid, but signed with the **Android Debug** certificate, not a production key |
| APK SHA-256 | `7f201cdf275832a04a246db208982cdb896b3ed207c172ac1f96a3fc2cc89edc` |
| Source identity | `app.json`, Gradle and the Kotlin package path agree on `com.redevelops.reawake` |

### Recorded in the project, not re-run in this packaging pass

- `npx tsc --noEmit` — reported exit 0 after the rebrand.
- `node scripts/check_content.mjs` — reported exit 0: 17 missions, 95 sounds, 8 categories.
- `npx expo config --type public` — reported exit 0 with the new identity.
- `npx expo prebuild --platform android --clean` — reported exit 0.
- `npx expo export --platform web` — reported exit 0.
- Gradle release build — reported `BUILD SUCCESSFUL` for arm64-v8a, then all three ABIs.

These are historical results, not checks repeated for this package. The current source contains known defects listed in section 4, so do not describe the current tree as fully validated.

### Implemented in code, runtime unverified

- Create/edit/delete/enable alarms; repeat days; snooze limits; one-time alarms.
- Native scheduling, closed-app ring path, full-screen intent, boot/time-change rescheduling, volume ramp, volume-key guard, custom sound fallback.
- All 17 missions, including sensor and microphone missions.
- Focus timer, Pomodoro cycle, manual breaks, focus music, timer notification.
- Sleep sounds/timer, timetable and class reminders.
- Wake log, insights, XP, quests, badges, local leaderboard.
- Themes, timer looks, Pro gates, test entitlement, promo interface.
- Local AsyncStorage persistence and old save merging.

### Partial, demo or mock

- **Sign-in is a local demo.** `src/screens/LoginScreen.tsx` accepts a plausible e-mail/phone or test code and creates a local account. There is no authentication server, password check or token.
- **Leaderboard is local only.** `src/screens/Leaderboard.tsx` shows this phone's data. There is no server.
- **Pro purchase has no store connection.** `src/lib/billing.ts` always returns `unconfigured`; no payment can be taken.
- **Promo backend is optional and currently unreachable from config.** `src/lib/entitlements.ts` supports a backend, but `PROMO_API_URL` is empty. The test code `1` is the only code.
- **Sensors, custom `file://` sounds, full-screen intent, OEM battery behaviour and volume-key blocking** have device-dependent limits documented in `KNOWN_ISSUES.md`; none were tested here.
- **Web is a UI preview only.** The native alarm engine and some sensors/audio paths do not exist on web.

### Not implemented

- Real account authentication or cloud sync.
- Server-backed leaderboard.
- Google Play Billing library and server-side purchase verification.
- Automatic migration of data from the old `com.restuder.alarm` package.
- iOS native project, build or testing.
- Automated tests and lint configuration in `package.json`.
- Localisation.
- Production signing identity.

## 4. Known bugs and tech debt, worst first

1. **The production/test channel switch reads the wrong JSON path, so test Pro cannot be disabled by setting `buildChannel` to `production`.**
   - File: `src/lib/testChannels.ts`.
   - It casts `appConfig.expo.extra` to `{ extra?: Extra }` and then reads `.extra`. The JSON is already `expo.extra`, so the lookup is empty and the code falls back to `"test"`.
   - Effect: `TEST_FEATURES` stays true, so the developer test unlock and test code can remain in a production-configured build. `PROMO_API_URL` also never reads `expo.extra.promoApiUrl`.
   - This is a release blocker and a Pro entitlement risk.

2. **Release builds use the Android debug key.**
   - File: `android/app/build.gradle`, release `signingConfig signingConfigs.debug`.
   - The APK is installable for testing but cannot be used for a Play release or a safe upgrade path.

3. **Google Play Billing is not connected.**
   - File: `src/lib/billing.ts`.
   - No billing library, no Play Console products, no licence test account, no verification server (`VERIFY_URL` is empty), no restore. The UI correctly reports this but cannot sell Pro.

4. **No Android runtime verification exists.**
   - No device or emulator was available. Install, launch, exact alarm delivery, closed-app ring, lock screen, reboot rescheduling, notifications, speaker loudness, sensors and volume-key blocking are all unverified.
   - This is the largest product risk after the release blockers.

5. **The visible app version is wrong.**
   - File: `src/lib/version.ts`, `APP_VERSION = "2.2.0"`.
   - Settings and About use this constant, so a 2.3.0 build shows 2.2.0 in the UI.
   - `package-lock.json` also still has root `"version": "1.0.0"` while `package.json` says 2.3.0.

6. **EAS identity still points at the old owner/project.**
   - File: `app.json`: `owner: "iamdeaths-team"` and the old EAS project id.
   - The slug is now `reawake`. EAS may reject or misattribute a build until the Expo project is moved/renamed and both values are updated.
   - No GitHub or Expo account access was available to check the remote state.

7. **No data migration from the old package.**
   - Files: `src/store.tsx` keeps `restuder.state.v4`; Android gives `com.redevelops.reawake` a new sandbox.
   - Existing `com.restuder.alarm` alarms, settings, logs and XP are not visible to the new package. No export/import or migration is implemented.

8. **The default release build path may fail in this 8 GB environment.**
   - `android/gradle.properties` enables R8 (`android.enableMinifyInReleaseBuilds=true`).
   - The prior release builds with minification enabled killed the Gradle daemon; the successful APK used `-Pandroid.enableMinifyInReleaseBuilds=false`.
   - This is an environment/build-configuration risk, not proof that a larger machine will fail.

9. **Current docs disagree with the APK and each other.**
   - `README.md` and `HANDOVER.md` say Android SDK Platform 36 / build-tools 36.0.0; `ENVIRONMENT_SETUP.md` says platform 37/build-tools 37.0.0; the APK reports compileSdk 37. The build-tools version actually used for the last APK is not recorded; this environment had 36.0.0 installed.
   - `PROJECT_STRUCTURE.md` lists `src/lib/quote.ts`; only `src/lib/quotes.ts` exists.
   - `AGENTS.md` tells an agent to use Expo Router and `src/app/`. This project does not use a router; `App.tsx` is a manual state machine, as `README.md` says. Do not add Expo Router to follow that section.
   - `KNOWN_ISSUES.md` says setting `buildChannel` to production removes test features, but item 1 above prevents that.
   - Treat source and APK evidence as authoritative until these documents are corrected.

10. **State persistence is a whole-blob rewrite.**
    - File: `src/store.tsx`.
    - Every change writes the complete JSON state to AsyncStorage with no debounce or size guard. Histories are capped, but write cost grows with state.

11. **No automated tests or lint.**
    - Files: `package.json` (no test/lint scripts), repository root.
    - Only TypeScript and `scripts/check_content.mjs` are available. Neither checks native runtime behaviour or the config-path bug.

12. **Account, leaderboard and Pro verification are local or absent.**
    - Files: `src/screens/LoginScreen.tsx`, `src/screens/Leaderboard.tsx`, `src/lib/billing.ts`.
    - Do not present any of these as server-backed or as a real purchase.

## 5. Git state

- Git root: `/workspace/chats/b9bbe14a8fa5b1dbe128fb99`; `.git` is a file pointing to the worktree metadata, not a directory.
- Branch: `freebuff/b9bbe14a8fa5b1dbe128fb99`.
- Commits: 2, both dated 2026-12-23: `d16cf40 Import cloud project files`, `f27521d Initial cloud project`.
- Tracked files: 0 (`git ls-files` is empty).
- The whole `reawake/` folder is **untracked**. The root status has 28 untracked entries, including the project, build artefacts and baseline copies. Nothing is committed for this project.
- Remotes: none. `git remote -v` is empty; no `origin` or `upstream` URL exists.
- GitHub repository: **unknown**. No remote is configured and no GitHub CLI/account access was available. It is not possible to say whether a private repository exists.
- No credential-bearing URL was found in the packaged files. No credential was included.

## 6. Last work, failures and next step

- The last app work completed the ReAwake rebrand at 2.3.0, rebuilt the Android release APK, inspected its identity/signature and prepared the source handover.
- **Build failure seen:** release builds with R8/minification enabled terminated with the exact message `Gradle build daemon disappeared unexpectedly`. The successful workaround was `-Pandroid.enableMinifyInReleaseBuilds=false`; the project default was not changed.
- **Runtime checks could not be done:** no device or emulator was available (`adb devices` empty; `/dev/kvm` absent). This is the main disappointment: the native alarm has not been proven on a phone.
- **Next fix wanted:** fix `src/lib/testChannels.ts` first so a production build really removes test Pro and reads the promo URL, then correct `APP_VERSION` and the lockfile version. After that, run a full device test of exact alarms, closed-app ringing, reboot rescheduling, notifications, each mission and custom audio.
- **Next feature wanted:** not stated by the owner. Do not invent one; confirm priority with the owner after the release blockers.

## 7. Current build and run instructions

### Prerequisites

- Node.js 24.x (built with 24.22.1), npm 11.x (built with 11.19.1)
- JDK 17
- Android SDK with Platform 37 (the APK reports compileSdk 37) and a compatible build-tools install; the exact build-tools version used for the last APK is not recorded
- NDK 27.1.12297006 and CMake 3.22.1
- An Android device/emulator for the native alarm; web cannot test it

### Install and static checks

```bash
cd reawake
npm ci
npx tsc --noEmit
node scripts/check_content.mjs
```

`package.json` has no `test` or `lint` script.

### Run

```bash
npm start
npm run android   # needs a connected device/emulator
npm run web       # UI preview only
```

### Local Android release build

```bash
npx expo prebuild --platform android --clean
cd android
./gradlew assembleRelease \
  --no-daemon --max-workers=1 \
  -Dorg.gradle.jvmargs="-Xmx2048m -XX:MaxMetaspaceSize=512m" \
  -Pandroid.enableMinifyInReleaseBuilds=false \
  -PreactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64
```

Output: `android/app/build/outputs/apk/release/app-release.apk`.

The reported success used the command above with minification disabled. The project default in `android/gradle.properties` still enables R8. A normal `./gradlew assembleRelease` may need more memory than this environment had.

### EAS

`eas.json` defines preview APK and production AAB profiles, but EAS is **not ready** until the owner, project id and slug are aligned in the ReDevelops Expo account. Do not report an EAS build as successful until that is done.

### Last build result

- Version: 2.3.0, versionCode 15
- Date: 2026-12-26 14:48 UTC (artefact timestamp)
- Result: success, release APK produced and archive-valid
- ABIs: arm64-v8a, armeabi-v7a, x86_64
- Signature: Android Debug certificate
- Size: 91,157,558 bytes
- SHA-256: `7f201cdf275832a04a246db208982cdb896b3ed207c172ac1f96a3fc2cc89edc`
- Not installed or launched; no device was available

## 8. Statements in BUILD.md and PROJECT_HANDOFF.md that are no longer true

Both files are historical (version 1.7.0) and must not be used as current instructions. Specific stale statements:

- Both say the current version is 1.7.0 with versionCode 9 and package `com.restuder.alarm`. Current: 2.3.0, code 15, `com.redevelops.reawake`.
- Both say there is no `android/` folder and native projects are generated only during EAS builds. Current: `android/` exists and is generated by `npx expo prebuild`; custom native code also exists in `modules/restuder-alarm`.
- Both say the alarm needs the app open or that the notification is only a backup. Current: a native `AlarmManager`/foreground-service path is implemented for a closed app. It is unverified on hardware.
- BUILD.md says a full-screen alarm over the lock screen needs native code and is not in the build. Current: native lock-screen/full-screen flags and a full-screen intent exist; device behaviour is unverified.
- BUILD.md's build IDs, APK/Expo artifact links and 1.7.0 test checklist are not current artefacts or current validation.
- PROJECT_HANDOFF.md's architecture, file map, state shape, 50-sound count and 17-version narrative predate 1.8–2.3. Current tree has 95 WAV assets, additional screens/libs and the native module.
- PROJECT_HANDOFF.md says the app is fully offline. Core alarm/features are still local, but optional Promo and purchase verification endpoints are designed in; Play Billing itself is not connected.
- BUILD.md's build commands use the old `restuder` folder and old EAS setup. Use section 7 instead.
- Both files contain old package paths (`com.restuder.alarm`), old scheme (`restuder://`), old support/test addresses and the old app name. These are historical and are not current identity.
- The statement that Home-button blocking and uninstall protection are impossible is still true for a normal app. Do not treat that as stale.

## Current local data note

The new package cannot read the old app's private AsyncStorage. The unchanged keys (`restuder.state.v4`, `restuder_alarm_engine`) make an import or same-package build possible in future, but no migration exists now. A user upgrading by installing `com.redevelops.reawake` starts with fresh app data.
