# ReWakey security checklist (Prompt 17)

This file lists what is enforced in code and what the owner must still do.
ReWakey is not unhackable. The controls below raise the cost and limit abuse.

## Server-authoritative Pro
- The client never grants Pro. Every Pro row comes from `entitlements` rows
  written by Edge Functions with the service role.
- A local `pro` flag is ignored. The legacy test unlock conversion was removed.
- `app.json` sets `extra.buildChannel` to `production`, so the test unlock and
  the test promo code are compiled out of the APK. The CI test login
  (`EXPO_PUBLIC_ALLOW_TEST_LOGIN=1`) is a bundle-time flag and is off in the
  release APK.
- Client expiry times are only a cache for display. They never write a row.

## Play Integrity
- The app asks the Play Integrity native module for a token (`src/services/integrity.ts`).
- `redeem-code`, `referral-qualify`, `rewarded-claim` and `play-integrity-verify`
  verify the token server-side: decode with the Google service account, check
  package name, `PLAY_RECOGNIZED`, `MEETS_DEVICE_INTEGRITY` and a 10-minute
  timestamp window.
- `PLAY_INTEGRITY_ENFORCE=1` turns rejection on. Without it the server still
  rate-limits every claim. Integrity checks never block alarms or missions.
- Owner step: fill `meta-data com.redevelops.rewakey.PLAY_INTEGRITY_CLOUD_PROJECT_NUMBER`
  in `AndroidManifest.xml` with your Google Cloud project number, link the app
  in Play Console, set `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` and
  `PLAY_INTEGRITY_PACKAGE_NAME` in Supabase secrets, test, then set
  `PLAY_INTEGRITY_ENFORCE=1`.

## Rate limits and abuse controls (server-side, `rate_events`)
- `redeem-code`: max 10 attempts per user per hour, one redemption per code
  per user, expiry / active / max_uses checks, input validation.
- `referral-qualify`: max 10 code attempts per user per hour, max 60 alarm
  checks per hour, one referee row per account, self-referral blocked,
  referral code regex `^[A-Z0-9]{4,20}$`, one grant per referral.
- `rewarded-claim`: 5-minute cooldown, 8 claims per day, 24 hours per claim,
  3-day (72-hour) bank cap. One grant per call; the row is written by the server.
- `support-ticket`: one ticket per email every 2 hours, max 5 per sender IP
  per day, email and length validation, caller id taken from the JWT (never
  from the request body).
- `email-consent`: caller only, updates the caller's own row.
- Errors are returned to the app and shown; failures are never silent.

## RLS audit (`supabase/migrations/20261230_prompt17.sql`)
- RLS is on for profiles, entitlements, wake_events, referrals,
  support_tickets, promo_redemptions, promo_codes, rate_events,
  account_deletions.
- All old policies on these tables are dropped first, so a wide old policy
  cannot stay behind.
- Profiles: own read, own insert, own update (with check).
- Entitlements: own read only. No client write.
- Wake events: own read and own insert.
- Referrals: own read only (referrer or referee). No client write.
- Support tickets: own read only. Inserts go through the Edge Function.
- Promo redemptions: own read only.
- promo_codes, rate_events, account_deletions: RLS on, no policy, service role only.
- No anon write policy exists on any table. No secret or service-role key is
  in the repo or the app. `scripts/security_scan.mjs` fails the build on one.

## Release hardening
- R8 minify and resource shrinking are on (`android/gradle.properties`), and
  the CI build no longer turns minify off.
- Keep rules for the app's native modules are in `android/app/proguard-rules.pro`.
- The CI build fails when the R8 mapping file is missing or the app classes
  are not obfuscated.
- `verify_release_apk.sh` fails when the APK is debuggable, has no Hermes
  bundle, or has the wrong version.
- `android:usesCleartextTraffic="false"` and a network security config with no
  cleartext allowed. HTTPS only.
- `android:allowBackup="false"`.
- No debug screen: the unused Diagnostics page was removed.
- CI security workflow: `npm audit --omit=dev` report, critical gate, and
  `scripts/security_scan.mjs`.
- Open finding: one high advisory in `node-forge` pulled by `@expo/cli`
  (build tooling only, not in the APK). Fix needs an Expo CLI update.

## Account deletion
- `delete-account` hashes the email (SHA-256), inserts one `account_deletions`
  row with the hash only, deletes entitlements, wake events, referrals,
  support tickets, promo redemptions, rate events and the profile, then
  deletes the auth user. No readable email or profile is kept. Local alarms
  stay on the phone.
- The minimal retained record is the email hash plus the deletion time.

## Owner steps still open
- Supabase: run both migrations, deploy all seven functions (see DEPLOY.md).
- Play Console: link the app, enable Play Integrity, add the cloud project
  number. AdMob: set the SSV callback URL to a server endpoint you control
  before live rewarded ads (see DEPLOY.md).
- Signing: every release APK signs with the fixed sideload key in
  `android/app/sideload.keystore` (public, in the repo; do not use it for
  Play), with the v1, v2 and v3 schemes. The build fails if the APK is not
  signed with that key and all three schemes. Side-load phones that still
  hold a build from v2.9.0 or older (debug-key signed, SHA-256 `b4607534…`)
  must uninstall that app once; updates from v2.9.1 install in place. The
  build also fails when compileSdk is higher than targetSdk (preview SDK
  marker), because some installers reject such an APK. Use your own upload
  key before Play; Play App Signing protects the final key.
- Sentry: `app.json` `extra.sentryDsn` is empty, so crash reports are off. Add
  a DSN to turn them on.
