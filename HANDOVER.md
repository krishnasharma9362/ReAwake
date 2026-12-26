# Handover summary

## Identity

| Item | Value |
| --- | --- |
| Organisation | ReDevelops |
| App name | ReAwake |
| Package | `com.redevelops.reawake` |
| Version name | 2.3.0 |
| Android versionCode | 15 |
| Scheme / deep link | `reawake://` (alarm deep link: `reawake://alarm/<id>`) |
| Expo project owner | `iamdeaths-team` |
| EAS project id | `4cb07db3-7680-47c9-a6f9-6d1731e345c1` |

The app was renamed from Restuder Alarm to ReAwake at 2.3.0. The alarm engine, native services, receivers, audio, missions, storage and UI were kept. Internal native module names and storage keys were not renamed, to avoid breaking the alarm engine and saved data. `REBRAND_2.3.0.md` lists every change and every remaining Restuder reference.

## Framework and SDK versions

| Item | Version |
| --- | --- |
| Expo SDK | 58.1.5 |
| Expo CLI | 58.1.27 |
| React Native | 0.88.2 |
| React | 19.3.0 |
| TypeScript | 6.0.3 |
| New Architecture | enabled |
| Hermes | enabled |
| Gradle | 9.4.1 |
| JDK | 17 |
| Min SDK | 24 |
| Compile SDK | 36 |
| Target SDK | 36 |
| Build tools | 36.0.0 |
| Node | 24.22.1 |
| npm | 11.19.1 |

Android Gradle Plugin is resolved by the Expo SDK 58 / React Native version catalog, not pinned in `android/build.gradle`.

## Build configuration

- `app.json`: permissions, plugins (`expo-audio`, `expo-sensors`, `expo-notifications`, local `withAlarmActivity`), adaptive icon, splash, `extra.buildChannel`.
- `eas.json`: `preview` = APK, `production` = AAB.
- `android/gradle.properties`: `reactNativeArchitectures=arm64-v8a,armeabi-v7a,x86_64`, Hermes, new architecture, 3 GB Gradle heap.
- Release signing: currently the debug key. Replace before publishing.
- No secrets are stored in the source. No `.env` values are read at runtime.

## Included in this handover

- All TypeScript/React source under `src/`, `App.tsx`, `index.ts`.
- Local native module `modules/restuder-alarm` with all Kotlin files, manifest, Gradle and raw sounds.
- Generated `android/` project (manifest, Kotlin app files, resources, Gradle, wrapper).
- Expo config plugin `plugins/withAlarmActivity.js`.
- Assets: icons, splash, adaptive icon layers, all bundled WAV sounds.
- `package.json`, `package-lock.json`, `app.json`, `eas.json`, TypeScript config. Expo SDK 58 supplies its own Babel preset; the project has no separate `babel.config.js` (adding one without a top-level preset breaks the build).
- Content check and sound-generation scripts.
- All existing changelogs and old handover/build notes, including stale ones.
- New handover documents: `README.md`, `PROJECT_STRUCTURE.md`, `FEATURE_INVENTORY.md`, `NATIVE_ANDROID.md`, `ENVIRONMENT_SETUP.md`, `KNOWN_ISSUES.md`, `REBRAND_2.3.0.md`, this file, `.env.example`, `.gitignore`.

## Excluded

- `node_modules/` — reinstalled with `npm ci`.
- `android/.gradle/`, `android/build/`, `android/app/build/` — generated build caches.
- `android/local.properties` — machine-specific SDK path.
- `.expo/`, `dist/`, `web-build/` — generated development and web output.
- `android/app/src/main/assets/index.android.bundle` — generated JS bundle.
- `*.apk`, `*.aab`, `*.jks`, `*.keystore`, `.env`, `.env.local` — build output, signing material and local secrets.
- `.git/` — repository history is not part of this handover.

Everything needed to rebuild is included. The only external requirement is the toolchain and, optionally, Expo/EAS.

## Validation done for this rebrand

Run after all rebrand edits, in this environment:

- `npx tsc --noEmit` — exit 0.
- `node scripts/check_content.mjs` — exit 0 (17 missions, 95 sounds, 8 categories).
- `npx expo config --type public` — exit 0; reports name ReAwake, slug reawake, scheme reawake, package `com.redevelops.reawake`.
- `npx expo prebuild --platform android --clean` — exit 0.
- `npx expo export --platform web` — exit 0.
- `./gradlew assembleRelease` (arm64-v8a, then all three ABIs) — `BUILD SUCCESSFUL`.
- APK inspected with `apkanalyzer`: application id `com.redevelops.reawake`, version name 2.3.0, versionCode 15, label `ReAwake`, deep-link scheme `reawake`, activity `com.redevelops.reawake.MainActivity`, minSdk 24, targetSdk 36.
- APK contains native libraries for arm64-v8a, armeabi-v7a and x86_64.
- `apksigner verify` — APK is signed, with the Android debug certificate.
- The release APK was built with `-Pandroid.enableMinifyInReleaseBuilds=false` because the R8 step ran out of memory in this 8 GB environment. The default in `gradle.properties` is still `true`.
- **Not tested:** install, launch, alarm scheduling, ringing, reboot rescheduling and notifications. No Android device or emulator is available here (`adb devices` is empty, and there is no KVM device for an emulator). These runtime checks are still open.

## Manual setup still required

1. **Release signing.** Create a keystore, add a release `signingConfig`, keep it out of the repository.
2. **Production channel.** Set `expo.extra.buildChannel` to `"production"` before a store build.
3. **Play Billing.** Add a billing library, create the three product ids, set `VERIFY_URL` to a server that verifies purchase tokens, and test with a licence test account.
4. **Promo backend (optional).** Set `expo.extra.promoApiUrl` to a server that validates codes.
5. **GitHub.** Create the repository, upload the project, and use the initial commit message below. No remote was contacted.
6. **Device test.** Run a full alarm test on a real phone: closed app, lock screen, reboot, exact-alarm permission on and off, each mission, custom sound.
7. **New Play listing.** The package id is now `com.redevelops.reawake`, so this is a new app identity in Google Play. Existing installs of `com.restuder.alarm` cannot upgrade in place. A production keystore must be created and kept safe before the first upload.

## Recommended initial commit message

```
chore: rebrand Restuder Alarm to ReAwake 2.3.0 under ReDevelops

Complete source, assets, native Android module and generated project.
Adds setup, feature, native, environment and known-issue documents.
```
