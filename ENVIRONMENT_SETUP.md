# Environment setup

## Node and package manager

| Tool | Version used |
| --- | --- |
| Node.js | 24.22.1 |
| npm | 11.19.1 |
| Expo CLI | 58.1.27 (local, via `npx expo`) |
| EAS CLI | 16 or newer (`npx eas-cli@latest`) |

Install dependencies from the lockfile:

```bash
npm ci
```

Do not use `npm install` unless you intend to change versions. The lockfile has 528 package entries.

## Android build toolchain

| Tool | Version |
| --- | --- |
| JDK | 17 (built with 17.0.21+2) |
| Gradle | 9.4.1 (wrapper) |
| Android Gradle Plugin | supplied by Expo SDK 58 / React Native 0.88 version catalog |
| Android SDK Platform | 37 (observed in the built APK) |
| Build tools | 37.0.0 |
| Min SDK | 24 |
| ABIs built | arm64-v8a, armeabi-v7a, x86_64 |

Set:

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"
```

Install SDK packages:

```bash
sdkmanager "platforms;android-37" "build-tools;37.0.0" "platform-tools" "ndk;27.1.12297006"
```

The NDK version must match the one React Native 0.88 expects. Gradle reports the exact missing package if it differs.

## Environment variables

Create a local `.env` from `.env.example` only if you need the optional services. The mobile app does not read `.env` at runtime. Build and service settings are compiled from `app.json` and source constants.

### App / build

| Variable | Required | Use | Where to get it |
| --- | --- | --- | --- |
| `EXPO_TOKEN` | Optional | Non-interactive EAS cloud builds | expo.dev → Account settings → Access tokens |
| `EAS_PROJECT_ID` | Optional | Overrides the project id already in `app.json` | expo.dev project settings |
| `ANDROID_HOME` | Required for local Android build | Android SDK path | local install |
| `JAVA_HOME` | Required for local Android build | JDK 17 path | local install |

### Pro / promo / billing

| Variable | Required | Use | Where to get it |
| --- | --- | --- | --- |
| `PROMO_API_URL` | Optional | Server that validates promotional codes | your backend; set in `app.json` under `expo.extra.promoApiUrl` |
| `PURCHASE_VERIFY_URL` | Optional | Server that verifies a Play purchase token | your backend; set `VERIFY_URL` in `src/lib/billing.ts` |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Optional | Server-only credential for Play Developer API verification | Google Cloud service account |

**Never put a service-account JSON, a private key or a signing password in the app or in this repository.** Purchase verification must run on a server.

### Android signing

The repository does not contain a keystore. The generated release build currently uses the debug key. For a Play release, create a keystore outside the repo and add a `signingConfigs.release` block in `android/app/build.gradle` (or an Expo config plugin) that reads:

| Variable | Required for Play | Use |
| --- | --- | --- |
| `REAWAKE_STORE_FILE` | Yes | absolute path to the `.jks` file |
| `REAWAKE_STORE_PASSWORD` | Yes | store password |
| `REAWAKE_KEY_ALIAS` | Yes | key alias |
| `REAWAKE_KEY_PASSWORD` | Yes | key password |

These names are a suggestion. They are not read by the current build.

## External services

| Service | Needed now | Notes |
| --- | --- | --- |
| Expo / EAS | Optional | Cloud APK/AAB builds. Local Gradle works without it. |
| Google Play Billing | Optional, not configured | Purchase UI is present; checkout cannot start. |
| Promo backend | Optional | Without it only test code `1` works in the test channel. |
| Purchase verification server | Optional, required for real purchases | Must validate the Play purchase token. |
| Analytics / crash reporting | Not used | None is installed. |

## Build channel

`app.json` has:

```json
"extra": { "buildChannel": "test" }
```

- `test`: developer card and test code `1` are present.
- `production`: both are absent. Set this before a store build.

## Release steps

1. `npm ci`
2. Set `buildChannel` to `"production"`.
3. Add a release keystore and signing config.
4. Configure Play products and `VERIFY_URL` if you want purchases.
5. Build the AAB:
   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```
   or locally:
   ```bash
   npx expo prebuild --platform android --clean
   cd android && ./gradlew bundleRelease
   ```
6. Upload the AAB to Play Console.
