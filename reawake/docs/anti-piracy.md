# ReWakey anti-piracy and Pro protection

## Pro entitlement rules

- Pro is read from the server `entitlements` table for the signed-in account.
- The app caches only the last known expiry for offline grace.
- The client never trusts a local editable flag, purchase state, or the client clock alone.
- A modded APK or local edit must not grant Pro features that need server data.
- Offline use keeps alarms ringing and keeps the cached Pro state until expiry.

## Play Integrity contract

Client:
- On sign-in, purchase claim, promo redeem and referral claim, request a Play Integrity token.
- Send the token to an Edge Function, for example `play-integrity-verify`.
- Request body: `{ "token": "...", "action": "sign_in" | "purchase" | "promo" | "referral" }`.
- The client blocks promo, referral and purchase-claim actions when verification fails.
- Alarm ringing is never blocked by an integrity failure.

Server:
- Verify the token with Google Play Integrity.
- Check the app package name and signing certificate.
- Store the result and return `{ "ok": true }` or `{ "ok": false, "message": "..." }`.

Status:
- The client contract is documented here.
- Play Integrity token acquisition is not implemented in this build because no Play Integrity library is installed.
- R8/ProGuard and resource shrinking are enabled in `android/gradle.properties` and `android/app/build.gradle`.

## Release build rules

- `expo.extra.buildChannel` must be `production`.
- In production, test code 101, test Pro unlock and preview accounts are compiled out.
- No secrets are stored in the APK.
- Signing-certificate checks happen on the server.

## Account-bound Pro

- Entitlements are tied to the account.
- Restore purchases goes through Google Play plus server verification.
- Device and session limits are documented by the server; the client does not enforce them.
