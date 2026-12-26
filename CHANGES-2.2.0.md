# Restuder Alarm 2.2.0

> **Historical document.** This file was written when the app was called Restuder Alarm. ReDevelops renamed it to ReAwake at version 2.3.0. The text below is kept unchanged as a record.

Version 2.2.0, versionCode 14. Same package `com.restuder.alarm`, same signing key.

## What changed

### Media volume only
- The alarm always rings on the Android **media** stream now. The alarm and ringtone streams are never used.
- The "Media volume / Alarm volume" choice is gone from Settings. One line shows that media volume is in use.
- Native playback uses `USAGE_MEDIA` and media audio focus, so the media slider controls the alarm.
- The optional "Raise media volume while ringing" switch (off by default) now changes the media stream and puts the old value back when the alarm stops. It is the only feature that changes a system volume, and it needs this switch.
- Old saved alarms that said "alarm" are forced to media in Kotlin, so an upgrade can never ring on the alarm stream.

### Permission setup screen
- Short heading "Let your alarm ring", a 4-step progress bar and four compact cards.
- Each card: icon, title, real status badge, one action and a small ⓘ button for the short explanation.
- The action follows the state: **Allow / Enable / Fix** when missing, **Manage** when already allowed. A green badge never appears next to an "Allow" button.
- Battery uses the package-specific exemption request, not the phone-wide app list.
- The state is read again every time the app comes back from Android Settings.

### Missions check their own answers
- No Check button anywhere. Math Sprint checks as soon as the typed number is complete, then moves to the next sum.
- Type It, Word Scramble, Spell It and Digit Memory pass by themselves at the exact full answer. A wrong full-length answer shows a red box and stays editable.
- Wake-up Check already passed on the exact line; the copy now says so without a button.
- Mission texts in the catalogue were updated to match.

### Less text
- Settings menu, Account & Data, Pro card and Reliability cards use shorter lines.
- Alarm behaviour and Extreme Wake Mode use examples: `18% → 100% · 45 seconds`.
- The ring screen footer is one short line.

### Kept from 2.1.0
- Native scheduling, full-screen intent, boot recovery, volume-key guard while ringing.
- Stable mission ids end to end; unknown id shows an error, never a different game.
- Top toast for success, persistent error panel for scheduling failures.
- 95 bundled sounds, 8 categories, 3 free + Pro in each; Featured shelf (not a live chart).
- Sleep autoplay, centre play/pause, 3 free + Pro tracks in Nature, Gentle, Lo-fi, Study.
- Aurora and Ember are Pro; Wake-up Check is Pro; no test unlock in release builds.
- Settings page stack with Back that never closes the app from a nested page.

## Checks run
- `tsc --noEmit` clean.
- `node scripts/check_content.mjs`: 17 missions, 95 sounds, 8 categories, every sound has WAV + OGG.
- `npx expo export --platform web` clean; deployed preview used for the UI tests below.
- Browser tests on the deployed web build:
  - Settings shows Account & Data near the top, one Alarm & Wake-up group, Help & About at the bottom, version 2.2.0.
  - Alarm behaviour has no audio-stream choice; it shows "Media volume · Always".
  - Test ring shows Math Sprint with no Check button; typing `12` for `3 + 9` advanced to the next sum by itself.
  - Emergency stop returned to the Alarm behaviour page, and Back went back through Settings without closing the app.
  - Sleep: tapping Forest Rain started playback at once, showed ON and the centre pause button.
  - Alarm setup shows four compact cards with real "Unable to verify" states on web and one action each.
- Android APK: built locally with JDK 17 and Android SDK 36, signed with the EAS **remote keystore** (same key as 2.1.0). `versionName 2.2.0`, `versionCode 14` checked in the manifest.

## Not tested (no Android phone or emulator here)
- Ringing from a closed app, over the lock screen, after reboot, in Doze or with battery limits.
- Real volume-key blocking on a physical volume press.
- Actual loudness of the media stream on a speaker, and the media-volume raise/restore path.
- Battery exemption dialog and the Samsung "Sleeping apps" step.
- Google Play Billing: still not configured. The Pro page does not sell anything.
- Wake-up Check with the screen locked.
