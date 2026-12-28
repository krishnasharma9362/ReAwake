# Crash reports

ReWakey uses Sentry, which has a free tier. The app is already wired. It starts
Sentry only when a DSN exists, so a build without one makes no crash network
call at all.

## Owner steps (about 5 minutes)

1. Open https://sentry.io and create a free account.
2. Create a project. Choose **React Native** as the platform.
3. Copy the **DSN** from Settings > Projects > (your project) > Client Keys (DSN).
   It looks like `https://<key>@o000000.ingest.sentry.io/0000000`.
4. Open `app.json` and put it in `expo.extra.sentryDsn`:

   ```json
   "extra": {
     "sentryDsn": "https://key@o000000.ingest.sentry.io/0000000"
   }
   ```

5. Build a new APK. `src/config.ts` reads the value, and `src/lib/crash.ts`
   starts the reporter.

Do not put the DSN in a secret. It is a public client key, like the Supabase
anon key. Never put a Sentry auth token in the app.

## What a report holds

- The error message and stack.
- App version, Android version, phone model.
- A random install id from Sentry. No account name or email.

## What a report never holds

Alarm labels, alarm times, missions, sounds, the account email or name, support
messages and referral codes. `beforeSend` deletes the user block and the alarm
fields before an event leaves the phone.

## Test it

1. Build with a DSN.
2. Open Settings > About and check the app version.
3. The test button is in the debug menu only. A release build sends a report
   when a real crash happens.

## Play Data Safety note

- Crash logs: collected, optional, for app stability and diagnostics.
- Not linked to the user identity.
- Encrypted in transit.
- The user can turn reporting off by using a build without a DSN; there is no
  in-app switch in this version, so the store answer is "collected for
  diagnostics, not shared for advertising".
- Privacy Policy section 1(d) states exactly this.
