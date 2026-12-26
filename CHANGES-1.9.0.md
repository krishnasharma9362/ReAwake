# Restuder Alarm 1.9.0 — UI/UX redesign

> **Historical document.** This file was written when the app was called Restuder Alarm. ReDevelops renamed it to ReWakey at version 2.3.0. The text below is kept unchanged as a record.

Version 1.9.0 · Android version code 11 · package `com.restuder.alarm`
Build profile: preview (APK) · previous version: 1.8.0 (code 10)

This release redesigns the experience. The alarm engine, missions, sounds,
storage key (`restuder.state.v4`), timer, timetable, achievements and statistics
are kept. No user data is reset. New settings fields fill in with defaults when
an older save loads.

## What changed

### Alarm creation (new screen)
- One clean screen: big time wheel, optional label, compact repeat, one mission
  row, one sound row, and a fixed **Save alarm** button.
- Repeat offers Once, Weekdays, Weekends, Every day and Custom. The day row only
  appears for Custom.
- Mission row shows the current mission. It opens a short selection list with
  removable chips, quick picks and **See all 17 missions**. The full list shows
  each mission's description, tag, sensor use and difficulty support, with
  Preview and Add/Remove.
- Difficulty shows only when a chosen mission uses it (Word Scramble and Emoji
  Pairs do not).
- Advanced options holds snooze length, snoozes allowed, volume ramp, loud mode
  and Wake-up Check, so the main screen stays short.
- Duplicate guard: saving a second alarm at the same time and days shows a
  warning and needs a second tap. Existing scheduling is untouched.

### Sound selection (new screen)
- Dedicated full-screen picker with three shelves: **My sounds**, **Default** and
  **Trending**.
- Default shelves: Classic alarms, Morning, Gentle, Rain, Nature, Energetic,
  Study and focus, Fun. Trending sounds are bundled, so they work offline; the
  screen says so.
- One preview player, reused from the existing `expo-audio` code. Every row has a
  play/pause control, its name, its hint, its shelf and a clear selected state.
- My sounds: import from the phone, preview, use, remove. A phone sound plays
  while the app is open; a closed-app reminder uses a bundled sound.

### Wake-up Check is now a Pro feature
- New central entitlement module `src/lib/premium.ts` (`isPro`). Every gate uses
  it, so a real billing system only has to be wired there.
- Free users see a **PRO** label. Turning the switch on opens an explainer sheet
  that says what the check does and what stays free, with See Pro / Not now.
  The switch stays off.
- Alarms made while Pro keep their check, so a lapsed plan never breaks them.
- The Pro screen now states that no store billing is connected. No price is
  charged and no purchase is claimed. Pro can be switched on locally for testing.

### Settings (new structure)
A menu of groups, each on its own page:
- **Appearance** — app theme, timer look.
- **Account and profile** — local name edit, honest note that the profile is
  stored on the phone only, sign-out with confirmation.
- **Alarm behaviour** — default snooze and snooze count, vibration, volume
  explanation, test ring.
- **Alarm reliability** — real notification permission status, allow button,
  exact-alarm shortcut, battery-optimisation shortcut, app-settings shortcut, and
  a plain list of what Android does and does not allow (force-stop, power off,
  uninstall, battery delay).
- **Sounds and audio** — default alarm sound via the picker, imported sounds with
  preview and remove, focus music and sleep soundscape.
- **Missions** — default mission and difficulty, surprise missions, Wake-up
  Check status.
- **Notifications** — which notices are required and which are optional, test
  reminder.
- **Data and privacy** — counts of saved items, local-only note, delete all data
  with confirmation.
- **About and support** — version, version code, package, support email,
  licences note, Help, About, Terms.

### Reliability and housekeeping
- Reminders rebuild when the app returns to the foreground, so a clock change or
  a killed process does not leave an alarm at the wrong time.
- New default-sound, default-mission, default-difficulty and default-snooze
  settings feed new alarms, so a user sets things once.
- `RECEIVE_BOOT_COMPLETED` and `USE_FULL_SCREEN_INTENT` added to the manifest
  permissions (no accessibility, device-admin or kiosk tricks).
- Home is shorter: one main action, plus Focus; the quest board now lives on the
  Report screen only.
- New files: `src/lib/premium.ts`, `src/lib/reliability.ts`,
  `src/lib/soundCatalog.ts`, `src/screens/SoundPicker.tsx`,
  `src/screens/AlarmEditor.tsx` (rewritten), `src/screens/SettingsScreen.tsx`
  (rewritten).

## Checks run
- `npx tsc --noEmit`: no errors.
- `npx expo export --platform web`: succeeds.
- Web build (seeded test account) exercises:
  - New alarm screen, mission expand, See all missions, mission preview sheet.
  - Selecting a second mission, hitting the free 2-mission limit.
  - Wake-up Check gate as a free user: explainer shown, switch stayed off.
  - Wake-up Check as Pro: quote screen opened, quote saved with the alarm.
  - Sound screen: three shelves, Trending shelf, selecting Phonk Beat, the row
    updated, and the alarm saved with `sound: "phonk"`.
  - Save, duplicate warning on a same-time alarm, second-tap save.
  - A real alarm fired at its minute with a surprise mission. Finishing the
    mission closed the ring, saved one wake log and added XP.
  - Settings menu, reliability page, data page, about page, theme change saved.
  - Tabs Home, Sleep, Focus, School and Report render.
  - State survives a reload.

## Not verified (no Android device in this environment)
- Closed-app ring burst, notification channels and their sounds.
- Full-screen alarm notification behaviour.
- Rebooting the phone and rescheduling.
- Exact-alarm and battery-optimisation screens on a real phone.
- Importing a real audio file from the device picker.
- Sensor missions (shake, walk, scream) and sleep audio with the screen off.
- Behaviour on a force-stop, and real Google Play Billing (none is connected).
