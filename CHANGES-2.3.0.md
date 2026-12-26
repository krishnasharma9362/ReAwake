# Restuder Alarm 2.3.0

> **Historical document.** This file was written when the app was called Restuder Alarm. ReDevelops renamed it to ReWakey at version 2.3.0. The text below is kept unchanged as a record.

Version name 2.3.0 · versionCode 15 · package `com.restuder.alarm`.

Signing note: the original release keystore was not available for this build, so this APK is signed with the Android debug key. If you have an older Restuder build installed, uninstall it first (in-place upgrade will fail).

## What changed

### Pro
- One entitlement manager (`src/lib/entitlements.ts`). Every Pro gate reads it.
- Four separate sources: free, test, promotional, verified purchase.
- Developer Testing card on the Pro page with a TEST label: enable and disable Pro,
  and a separate "Remove test entitlement" action.
- Test redeem code `1` unlocks Pro and shows "Pro unlocked — Test promotional code".
  The unlock is saved, so it survives a restart.
- Test unlock and code exist only in the test channel. `app.json` sets
  `expo.extra.buildChannel`; a Play release build sets it to `production`, and the
  developer card and the code `1` are then not present.
- A promotional backend provider is in place. It is used only when a promo endpoint
  is configured; no promotional secret is stored in the app.

### Purchase
- Plan selection: Monthly, Annual, Lifetime.
- Plan review page shows plan, price source, period, renewal, trial, product id,
  cancel path, included features and subscription terms.
- Purchase, restore, cancellation, pending and error outcomes are handled by a
  billing state machine.
- Google Play Billing is **not configured** in this build. No price is invented and
  no payment is taken. The checkout step lists the exact missing configuration
  (Play Billing library, the three Play Console product ids, a licence test account,
  and a purchase verification endpoint).

### Focus timer
- Break button on the running timer with 5/10/15/20 minutes or a custom length.
- A manual break saves the exact focus time left and resumes it when the break ends.
- Skip break returns to the focus timer at once.
- Full Pomodoro cycle with configurable focus, short break, long break and rounds
  before a long break (defaults 25/5/15/4), plus automatic start toggles, chime and
  vibration.
- Timer state (session id, phase, timestamps, remaining time, cycles, paused state,
  method) is saved and rebuilds from timestamps, so a closed app or a recreated
  screen keeps the correct time.
- A finished focus block is not counted as a wake-up.

### Time picker and layout
- Hour and minute wheels are real scroll views with snapping. A fling reaches every
  value, including 00 and 59, and the first and last rows are reachable.
- Arrow buttons and a "Type the hour and minute" control give a non-wheel path.
- The wheel follows the phone's 12-hour or 24-hour format, with an AM/PM switch.
- The alarm editor now uses safe-area insets, so the title is below the status bar
  and the save button clears the bottom bar.

### Unchanged, kept on purpose
- Media stream only for alarms; no alarm or ringtone stream in the UI.
- Native alarm engine: AlarmManager, exact alarms, full-screen intent, native
  ringing activity, reboot and clock-change recovery, native looping player,
  volume ramp, optional media volume boost, volume-down guard.
- All 17 missions with stable ids, and automatic answer checking.
- Sound library, sleep soundscapes, compact settings, Aurora and Ember as Pro themes.
- User data is preserved. Old saves are merged; an old `pro` flag becomes a legacy
  test entitlement, never a purchase.

## Tested
- `tsc --noEmit`: passes.
- `node scripts/check_content.mjs`: missions, sounds and categories unchanged.
- `npx expo export --platform web`: bundle builds.
- APK inspected with `aapt2 dump badging` and `apksigner verify`: package,
  version 2.3.0 / 15, ABIs, minSdk and signature checked.

## Not tested (no Android device or emulator here)
- Installation and first launch on a real phone.
- Closed-app ring, lock screen, reboot, Doze, volume keys and speaker loudness.
- Real Play Billing checkout: not configured, so nothing could be purchased.
- Wheel drag feel on a physical touch screen (only the code path was checked).

## External configuration still needed for live billing
1. A Play Billing library in the Android build.
2. Product ids `restuder_pro_monthly`, `restuder_pro_annual`, `restuder_pro_lifetime`
   in Play Console.
3. A licence test account.
4. A server that verifies each purchase token (`VERIFY_URL` in `src/lib/billing.ts`).
5. `expo.extra.buildChannel` set to `production` in `app.json` for the store build.
