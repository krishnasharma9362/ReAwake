# ReAwake

ReAwake is the Redevelops alarm application (Expo / React Native, Android). It does not stop from one tap: the user must finish short wake-up missions before the alarm stops. It also has a Pomodoro focus timer, sleep sounds, a school timetable, XP and achievements, four themes, and a Pro screen.

> **Rebrand note:** renamed from Restuder Alarm to **ReAwake** at version 2.3.0. App name, Expo slug, scheme and Android package are `ReAwake`, `reawake`, `reawake://` and `com.redevelops.reawake`. Historical changelogs and a few internal identifiers still say Restuder.

## Project layout

- The React Native / Expo application and native Android alarm module are maintained at the repository root.
- Supabase migrations are stored in `supabase/migrations`.
- Do not put Supabase service-role keys, Google Play service-account credentials, App Store credentials, or signing keys in the repository.

## Current version

| Item | Value |
| --- | --- |
| App name | ReAwake |
| Version | 2.3.0 |
| Android versionCode | 15 |
| Package | `com.redevelops.reawake` |
| Expo SDK | 58 |
| React Native | 0.88.2 |
| React | 19.3.0 |

## Architecture

- **No router library.** `App.tsx` is one shell with a `tab` state and overlay states. Screens receive props and callbacks.
- **One store.** `src/store.tsx` uses React context + `AsyncStorage` (key `restuder.state.v4`).
- **One Pro truth.** `src/lib/entitlements.ts` owns the entitlement; test, promo and purchase sources are separate.
- **Native alarm engine.** `modules/restuder-alarm` is a local Expo module with Kotlin code: real `AlarmManager` alarms, foreground ring service, boot rescheduling. JavaScript is not needed for the alarm to ring.
- **Android folder is generated.** `android/` comes from `npx expo prebuild`; `plugins/withAlarmActivity.js` adds lock-screen flags and the volume-key override. Do not edit `android/` by hand.
- **Offline by default.** Alarms, timetable, XP, logs and the local account live on the phone.

## Backend

The initial Supabase migration creates `profiles`, `subscription_entitlements` (server-write only), `promo_codes` / `promo_redemptions` (server-side only), `user_consents`, and `support_requests`. Row Level Security is enabled on every table; clients can access only their own profile, consent and support data. No client policies exist for subscription or promo-code tables.

## Development

Requirements: Node.js 24.x, npm 11.x, JDK 17, Android SDK, and an Android device or emulator for the native alarm.

```bash
npm ci
npx tsc --noEmit
node scripts/check_content.mjs
npm start          # Expo dev server
npm run android    # build and run on a connected Android device
npm run web        # browser preview only; native alarm engine is not active
```

Audio assets are generated: `node scripts/make-sounds.mjs`, `node scripts/make-music.mjs`, `python3 scripts/make_sounds.py`, `python3 scripts/make_more_sounds.py` (ffmpeg required for OGG raw resources).

## Building

```bash
npx eas-cli@latest build --platform android --profile preview     # APK
npx eas-cli@latest build --platform android --profile production  # AAB
```

The generated Gradle project currently uses the debug signing key for release builds — fine for sideload testing, **not** for Google Play. Add a release keystore and `signingConfigs.release` before publishing.

## Status

Mobile source imported from the verified 2.3.0 handover, including the test-channel/version fix. Binary assets and remaining handover documents are included; audio is generated with `npm run generate:audio`. Supabase Auth providers, Play purchase verification, promo redemption and app auth wiring are next backend steps; see `CURRENT_STATE.md` and `KNOWN_ISSUES.md`.
