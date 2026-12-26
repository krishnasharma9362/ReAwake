> **Historical document.** This describes version 1.7.0 and is kept for history. It is superseded by `HANDOVER.md`, `README.md` and `KNOWN_ISSUES.md`. Some statements here are no longer true (for example, an `android/` folder now exists).

# Restuder Alarm — Project Handoff

Version: **1.7.0** (Android `versionCode` 9) · Package: `com.restuder.alarm` · Expo project owner: `iamdeaths-team`

This document is written from direct inspection of the source tree at `/workspace/chats/b9bbe14a8fa5b1dbe128fb99/restuder` and from the development history of this project (rounds 1.0.0 → 1.7.0). It describes only what is in the code. Where something is unverified or a guess, it says so.

Status labels used in this document:

- **[VERIFIED]** — implemented, checked by typecheck or by running the web build in a browser.
- **[CODE ONLY]** — implemented in source, never run on a real Android phone (no phone or emulator was available in the build environment).
- **[PARTIAL]** — implemented with a limit, fallback or mock.
- **[NOT IMPLEMENTED]** — planned or requested, but no code exists.

---

## 1. Complete project architecture

### 1.1 What Restuder Alarm is

Restuder Alarm is a native Android alarm app (Expo / React Native, TypeScript). Its purpose: an alarm must not stop from a single tap on Snooze. The user must finish one or more short "wake-up missions" (math sums, memory games, shaking the phone, walking steps, shouting) before the alarm stops. Around that core it adds a focus timer with calm music, a school timetable with class reminders, a wake-up log with a morning report and a local leaderboard, four app themes, and a Pro tier.

The app is **fully offline in this version**. All data is on the phone. There is no backend, no account server, no payment, and no analytics.

### 1.2 Folder and file map

Root: `restuder/`

```
AGENTS.md                     project instructions for AI agents (see §7.6)
App.tsx                       app root: providers, shell, all app-level logic (639 lines)
BUILD.md                      build history and phone test checklist
CHANGES-1.7.0.md              report + full code of the 1.7.0 changes
LICENSE                       MIT (Expo template header)
PROJECT_HANDOFF.md            this file
app.json                      Expo config (name, version, permissions, plugins)
eas.json                      EAS build profiles (preview=APK, production=AAB)
index.ts                      registerRootComponent(App)
package.json                  deps and scripts (527 packages in lockfile)
package-lock.json             lockfileVersion 3
tsconfig.json                 extends expo/tsconfig.base, strict: true
scripts/
  make-sounds.mjs             generates the alarm / SFX WAV files in assets/sounds
  make-music.mjs              generates the 20 calm music WAV loops
assets/
  icon.png, splash-icon.png, favicon.png,
  android-icon-foreground.png, android-icon-background.png, android-icon-monochrome.png
  sounds/*.wav                50 WAV files (bundled alarm sounds + music loops)
src/
  store.tsx                   global store: context + AsyncStorage persistence
  types.ts                    all TypeScript interfaces / unions
  theme.ts                    app themes (THEMES), GAME_THEME, ThemeContext
  components/
    ui.tsx                    shared UI kit: Button, Card, Chip, Label, Divider, FadeIn, Pill, PressScale, HeroGradient, ScreenHeader
    Wheel.tsx                 wheel picker (WheelColumn, TimeWheel) with tap-to-type pad
    MusicPanel.tsx            music picker + play/pause used inside FocusTimer
    MissionPreview.tsx        self-playing animated demo of each mission
  games/
    index.tsx                 MissionGame switch: MissionId -> game component
    shared.tsx                GameProps, GameFrame, AnswerInput, DotRow, Tile, useGameColors
    textGames.tsx             MathSprint, TypingTest, WordScramble, NumberOrder, DigitMemory, SpellIt
    visualGames.tsx           MemoryGrid, PatternRecall, ReactionTap, EmojiPairs, ColorTrap, OddOneOut, CardPairs
    bodyGames.tsx             ShakeIt, WalkIt, ScreamIt, TapFrenzy (sensors + mic)
  lib/
    notifications.ts          expo-notifications: alarm bursts, class reminders, timer notice, timer end
    sound.ts                  expo-audio single-player wrapper (alarm, ambient, preview, mute)
    sounds.ts                 sound catalog (50 ids), categories, Pro locks, source map, notifySoundFile()
    pickSound.ts              expo-document-picker for custom phone audio
    time.ts                   time/date helpers, nextOccurrence, streak, format helpers, id()
    timerMethods.ts           Classic, Pomodoro, 52/17, Ultradian 90, Study 45, Deep 120
    timerThemes.ts            6 full-screen timer looks
    quotes.ts                 50 wake-up quotes + loose text match
    feedback.ts               confirmAction, note, tapFeedback, successFeedback (haptics)
    version.ts                APP_VERSION = "1.7.0"
  missions/
    catalog.ts                17 mission definitions (id, name, emoji, blurb, how, tag, sensor), limits
  screens/
    LoginScreen.tsx           demo sign-in (Google button, email/phone field, test code 101, terms)
    Onboarding.tsx            5-step first-alarm walkthrough
    HomeScreen.tsx            alarms tab: clock, next alarm, streak, alarm list
    AlarmEditor.tsx           full-screen alarm editor + mission info sheet + quote picker
    TimerScreen.tsx           timer setup: length, focus method, timer look, music
    FocusTimer.tsx            full-screen running timer
    TimetableScreen.tsx       school timetable (rewritten in 1.7.0)
    InsightsScreen.tsx        morning report
    Leaderboard.tsx           local 7-day leaderboard modal (opened from InsightsScreen)
    SettingsScreen.tsx        settings tab + My sounds + links
    ProModal.tsx              Free vs Pro table and plan chooser (demo unlock)
    HelpScreen.tsx            FAQ + mailto support/feedback
    AboutScreen.tsx           story + review via mailto
    TermsScreen.tsx           draft terms modal
    Ringing.tsx               full-screen ringing UI + missions + snooze
    WakeCheckOverlay.tsx      post-dismissal quote typing check
```

No `android/` or `ios/` folder exists. Native projects are generated by Expo Continuous Native Generation (CNG) from `app.json` during the EAS build. **Never hand-write native folders.**

### 1.3 Architecture in one paragraph

`index.ts` registers `App`. `App` wraps `Shell` in `SafeAreaProvider` and `StoreProvider` (context store). `Shell` owns all app-level logic and screen switching: it is a **manual state machine, not a router** — `tab: "alarms" | "timer" | "school" | "insights" | "settings"` plus overlay states (`ring`, `editing`, `proOpen`, `activeCheck`, `notice`). There is no navigation library, no Expo Router, no deep links beyond the `restuder://` scheme in `app.json`. `Shell` reads the store through `useStore()`, computes the active theme from `state.settings.theme`, and passes plain props and callbacks to each screen. Screens are presentational: they receive data and `on*` callbacks as props; they never import the store. Only `App.tsx` calls the store. `ThemeContext` (from `src/theme.ts`) lets nested components call `useTheme()` without prop drilling. `src/lib/sounds.ts` keeps a module-level copy of the user's custom sound list (set from `Shell`), so the audio helpers can resolve `custom:<id>` sources outside React.

### 1.4 How screens communicate with the global store

- `src/store.tsx` exports `StoreProvider` and `useStore()`. `useStore()` throws if used outside the provider.
- `Shell` calls `useStore()` once and forwards slices + actions to screens as props (`HomeScreen alarms=… onToggle=…`).
- Screens never mutate the store directly.
- `src/lib/sounds.ts` is the only non-React module with mutable shared state (`registry` of custom sounds); `Shell` syncs it from `state.settings.customSounds` in an effect.

### 1.5 Data flow

1. **Hydration** — `StoreProvider` reads AsyncStorage on mount, merges with defaults, sets `ready`.
2. **UI** — `Shell` renders `LoginScreen` if `state.account === null`, then `Onboarding` if `!state.onboarded`, then the tab UI.
3. **User action** — screen calls a prop → `Shell` calls a store action (e.g. `saveAlarm`) → `setState` → React re-renders.
4. **Persistence** — an effect on `state` writes `JSON.stringify(state)` to AsyncStorage key `restuder.state.v4` after every change.
5. **Side effects** — `Shell` reacts to state changes:
   - 1-second `setInterval` updates `now`; effects watch `now` to fire alarms, advance timer phases, restore snoozes, and show wake checks.
   - a "signature" string of alarms + timetable + timer triggers `syncNotifications(...)` whenever it changes (and once on start).
   - a music effect starts/stops ambient audio with the timer state.
   - a notification-response listener opens `Ringing` when the user taps an alarm notification.

---

## 2. State management and persistence

### 2.1 Store implementation

`src/store.tsx`:

- One `useState<AppState>(INITIAL)` in `StoreProvider`. No Redux, no Zustand, no Immer.
- Storage: `@react-native-async-storage/async-storage` v2.2.0 (AsyncStorage). On Android this is SQLite-backed key/value storage; on web it is `localStorage`.
- Key: `const KEY = "restuder.state.v4"`. Older keys `restuder.state.v3`, `.v2`, `.v1` are read as a fallback on start (first non-empty wins) but are never written.
- Writes: `AsyncStorage.setItem(KEY, JSON.stringify(state))` in a `useEffect([state])`, guarded by a `loaded` ref so the initial empty state is never written over saved data. Errors are swallowed. **No debounce, no size limit, no write queue.** Every state change rewrites the whole JSON blob.
- Hydration: `AsyncStorage.multiGet([KEY, ...OLD_KEYS])` → `mergeState(saved)` → `setState`; `ready` becomes true in `finally`. While `!ready`, `Shell` shows "Waking up Restuder…" with a spinner.
- All actions are `useCallback` wrappers around `setState`, collected in a `useMemo` value.

### 2.2 State shape (`src/types.ts`)

```ts
export type ThemeId = "midnight" | "ember" | "aurora" | "ivory";
export type TimerMethodId = "classic" | "pomodoro" | "fiftytwo" | "ultradian" | "study" | "deep";
export type TimerPhase = "focus" | "rest";
export type TimerThemeId = "ink" | "aurora" | "sunset" | "mint" | "mono" | "linen";
export type SoundId = string;               // bundled id, or "custom:<id>"
export type MissionId =
  | "math" | "memoryGrid" | "shake" | "tapFrenzy" | "typing" | "patternRecall"
  | "reaction" | "scramble" | "emojiPairs" | "colorTrap" | "numberOrder"
  | "oddOneOut" | "digitMemory" | "spellIt" | "cardPairs" | "walk" | "scream";
export type Difficulty = 1 | 2 | 3;

export interface Alarm {
  id: string;
  hour: number;            // 0-23
  minute: number;          // 0-59
  label: string;
  days: number[];          // 0 = Sunday … 6 = Saturday. Empty array = one time only.
  enabled: boolean;
  sound: SoundId;
  missions: MissionId[];
  difficulty: Difficulty;
  snoozeMin: number;       // 0 turns snooze off
  snoozeLimit: number;     // max snoozes per firing
  ramp: boolean;           // start quiet, get louder over ~15 s
  loud: boolean;           // full volume at once, do-not-mix audio
  wakeCheck: boolean;      // quote typing check after dismissal
  checkDelay: number;      // minutes after dismissal
  wakeQuote?: string;      // quote id, e.g. "q1"
  lastFired?: string;      // "YYYY-MM-DD|HH:MM" guard against double firing
}

export interface Settings {
  theme: ThemeId;
  timerTheme: TimerThemeId;
  pro: boolean;
  haptics: boolean;
  customSounds: CustomSoundEntry[];   // { id, name, uri }
  focusMusic: SoundId;                // chosen calm track (default "deepFocus")
}

export interface Account {
  name: string;
  email: string;
  method: "google" | "email" | "phone" | "test";
  phone?: string;
  at: number;                         // timestamp
}

export interface ClassEntry {
  id: string; subject: string; room: string;
  day: number; hour: number; minute: number;
  remindBefore: number;               // minutes before class; 0 = at start
  enabled: boolean;
}

export interface WakeLog { date: string; at: number; missions: MissionId[]; }   // date = "YYYY-MM-DD"
export interface FocusEntry { at: number; minutes: number; }

export interface RingPayload {        // what the Ringing screen needs
  id: string; kind: "alarm" | "timer"; title: string; label: string;
  sound: SoundId; missions: MissionId[]; difficulty: Difficulty;
  snoozeMin: number; snoozeLimit: number; ramp: boolean; loud: boolean;
  wakeCheck: boolean; checkDelay: number; wakeQuote?: string;
  alarmId?: string; once?: boolean;
}
export interface PendingSnooze { id: string; at: number; ring: RingPayload; used: number; }
export interface WakeCheck { id: string; at: number; ring: RingPayload; }

export interface TimerState {
  total: number;                 // length of current phase, ms
  endsAt: number | null;         // absolute end time when running, else null
  pausedLeft: number | null;     // remaining ms when paused, else null
  method: TimerMethodId;
  phase: TimerPhase;
  round: number;                 // focus block number, starts at 1
  theme: TimerThemeId;
}

export interface AppState {
  alarms: Alarm[];
  settings: Settings;
  timetable: ClassEntry[];
  timer: TimerState;
  snoozes: PendingSnooze[];
  checks: WakeCheck[];
  log: WakeLog[];                // max 90, one entry per day
  focusLog: FocusEntry[];        // max 400
  account: Account | null;
  acceptedTerms: boolean;
  onboarded: boolean;
}
```

### 2.3 How each data group is stored

| Data | Where | Notes |
| --- | --- | --- |
| Alarms | `state.alarms` | Seeded with one disabled sample ("Morning run", 07:00, weekdays, math, wake check on). |
| Settings | `state.settings` | theme, timerTheme, pro, haptics, customSounds, focusMusic. |
| Timetable | `state.timetable` | Seeded with one disabled sample class (Maths, B12, Monday 09:00). |
| Account | `state.account` | Local object only. Sign-out sets it to `null` and keeps every other field. |
| Terms | `state.acceptedTerms` | Boolean. Must be true before any sign-in works. |
| Onboarding | `state.onboarded` | Set by `finishOnboarding()`. |
| Wake log | `state.log` | `addWakeLog(missions)` — one entry per calendar day (replaces same-day entry), newest first, capped at 90. |
| Focus log | `state.focusLog` | `addFocus(minutes)` — ignored if minutes <= 0; newest first, capped at 400. |
| Timer | `state.timer` | Persisted, including `endsAt`, so a running timer survives an app restart. |
| Snoozes | `state.snoozes` | Pending snoozed rings, in-memory/persisted but not scheduled with Android. |
| Wake checks | `state.checks` | Pending quote checks, same as snoozes. |

### 2.4 Migrations and compatibility

There is no versioned migration system. `mergeState(raw)` is the only compatibility layer:

- Missing or unparsable JSON → `INITIAL`.
- `settings` is merged over defaults; unknown `theme` falls back to `"ivory"` (the old `"daylight"` light theme was removed in 1.2.0); unknown `timerTheme` falls back to `"ink"`.
- Every saved alarm is spread over `SAMPLE` defaults (`{ ...SAMPLE, ...alarm }`) so old alarms without new fields get defaults.
- `timer` is merged over the initial timer. `snoozes`, `checks`, `log` default to `[]`; `focusLog` must be an array; `account`, `acceptedTerms`, `onboarded` default to `null/false`.
- **Gaps:** timetable entries, alarms' `missions` ids, `sound` ids and `log` entries are not validated. Renaming a mission or sound id would leave dead references (`MISSION_MAP[mission].emoji` in HomeScreen would throw on an unknown mission id).
- Key bump rule: the key went v1→v4 across rounds. Any incompatible shape change must bump `KEY` and add a transform, or accept old keys are only a fallback.

---

## 3. Alarm system

### 3.1 Creating and editing alarms

- `HomeScreen` "+ New alarm" → `setEditing(newAlarm())`. `newAlarm()` (store.tsx) makes a new alarm at `now + 5 minutes`, weekdays, enabled, sound `siren`, mission `math`, difficulty 2, snooze 5 min × 2, ramp on, loud off, wake check on after 3 min, quote `q1`.
- `AlarmEditor` is a full-screen `Modal`. It edits a local `draft` copy. Fields: time (`TimeWheel` with tap-to-type), label, repeat presets (Once / Weekdays / Weekends / Every day) + 7 day toggles, missions (chips; 3 visible, "Show all 17"), difficulty (Easy/Normal/Hard), sound (category chips, one group open at a time, "My sounds" with "Add from phone", 3.2 s preview on tap), Loud mode, Wake-up check (+ quote picker + delay chips 1/2/3/5/10 min), Volume ramp (shown off when Loud is on), snooze length (Off/5/10/15/20) and snoozes allowed (0/1/2/3/5).
- Save is disabled when `missions.length === 0`. `Save` calls `saveAlarm({...draft})` and closes. `Delete` calls `confirmAction(...)` (native Alert / `window.confirm` on web) then `deleteAlarm`.
- Pro limits: `missionLimit(pro)` = 2 free, 5 Pro. Trying to add more shows an inline red note. Locked sounds open `ProModal` (they are not applied).
- The sample alarm (`id: "sample-morning"`) cannot be deleted while it is still disabled.

### 3.2 One-time and recurring alarms

- `days: []` = once. `repeatLabel` prints "Once", "Every day", "Weekdays", "Weekends", or day names.
- When a `once` alarm finishes (missions done), `completeRing()` sets `enabled = false` on that alarm.
- Recurring alarms stay enabled; re-firing is prevented by `lastFired` — a key `"YYYY-MM-DD|HH:MM"` written in the same `setAlarms` update that opens the ring. This prevents a double fire within the same minute (including after an app restart).

### 3.3 Day selection and scheduling (in-app)

`nextOccurrence(alarm, from)` in `src/lib/time.ts` checks offsets 0…7 days, builds the candidate date at `hour:minute`, skips candidates `<= from`, and accepts when `days.length === 0 || days.includes(day)`. Home screen, morning report and notifications all use it.

### 3.4 Notification permissions

`requestNotificationPermission()` calls `getPermissionsAsync()` then `requestPermissionsAsync()`. It is called inside `syncNotifications` and `sendTestNotification`. If not granted, `syncNotifications` returns after cancelling scheduled notifications (so nothing is scheduled). Settings → "Test reminder" calls `sendTestNotification(10)` and shows a hint if permission was denied. Android 13+ `POST_NOTIFICATIONS` is declared in `app.json`.

### 3.5 Android notification channels

`prepareChannels()` creates, on Android:

- `timer` — "Focus timer": `importance: LOW`, `sound: null`, no vibrate, no badge, public on lock screen. Not an alarm.
- `alarm-siren`, `alarm-beeps`, `alarm-chime`, `alarm-dawn` — one per bundled sound file: `importance: MAX`, `sound: <name>.wav`, vibration pattern `[0,500,250,500]`, `bypassDnd: true`, public on lock screen.

The four WAVs are copied into the native project by the `expo-notifications` config plugin (`app.json` `sounds` array). Only these four can sound when the app is closed. `notifySoundFile(id)` in `src/lib/sounds.ts` maps any sound to one of the four by category: Soft/Nature/Study → `dawn.wav`; Lo-fi/Trending → `chime.wav`; Memes → `beeps.wav`; everything else (Alarms, custom) → `siren.wav`. So a chosen sound may sound different when the app is closed.

### 3.6 Exact alarm scheduling

`app.json` requests `SCHEDULE_EXACT_ALARM` and `USE_EXACT_ALARM`. `syncNotifications(alarms, classes, timer)` runs on start and whenever the "signature" changes:

1. `cancelAllScheduledNotificationsAsync()`.
2. `requestNotificationPermission()`; stop if not granted.
3. `prepareChannels()`.
4. For each enabled alarm, compute `nextOccurrence`; take the first 6 upcoming alarms; for each call `scheduleAlarmBurst`.
5. Schedule timetable reminders (up to 40 entries).
6. `syncTimerNotice(timer)` and, if running, `scheduleTimerEnd(timer.endsAt)`.

`scheduleAlarmBurst` schedules **10 notifications** at `alarm time + index × 45 s` (about 7 minutes of repeated ringing) with `type: DATE`, the matching `alarm-*` channel and `content.sound` = the WAV file, `priority: MAX`, `sticky: true`, `autoDismiss: false`, `color: "#E3B368"`, `data: { alarmId }`. The first body is "Time to get up. Tap to open Restuder Alarm and finish your missions."; the rest say "Still ringing. Finish your mission to stop it.".

The signature string includes alarm id/enabled/hour/minute/sound/days, timetable id/enabled/day/hour/minute/remindBefore/subject, timer `endsAt`/`pausedLeft`/`phase`, and a `syncTick` counter that is bumped after a ring completes or a snooze is made. The effect skips work when the signature is unchanged.

### 3.7 Triggering while the app is open (foreground)

`Shell` has a 1-second clock (`now`). On each tick, if the app is not ringing and no wake check is active, it looks for an enabled alarm whose hour+minute equal `now`, whose `days` include today (or is empty), and whose `lastFired !== fireKey(now, "HH:MM")`. If found, it writes `lastFired`, resets the snooze counter, and calls `toRing(alarm)` → `setRing(...)`. `Ringing` covers the whole screen and starts the sound (`startSound(ring.sound, ring.ramp, ring.loud)`), looping, plus repeating vibration (`Vibration.vibrate([0,600,400], true)`) when haptics are on and not web.

This is the only path that gives the full mission experience.

### 3.8 Background / closed / reboot

- **Backgrounded (process still alive):** the 1-second JS interval keeps running while the OS keeps the JS runtime alive; Android may throttle or suspend it. Not verified on hardware.
- **Closed (process killed):** only the scheduled Android notifications remain. They ring as loud alerts on the `alarm-*` channel with the bundled WAV, every 45 s for about 7 minutes. They do **not** show missions by themselves.
- **Opening from the notification:** `Notifications.addNotificationResponseReceivedListener` (plus `getLastNotificationResponseAsync()` for a cold start) reads `content.data.alarmId`, finds the alarm, and calls `setRing(toRing(alarm))`. `answered` ref guards against handling the same notification twice. Result: the full alarm screen with missions opens.
- **Reboot:** there is no boot receiver and no `expo-task-manager` background task. Android normally drops scheduled notifications on reboot. The app re-schedules everything when it is next opened (the sync effect runs on start because `lastSignature` starts as `null`). Until then no reminder fires.
- **Snooze and wake-check while closed:** both are evaluated only by the in-app interval, so they do not happen when the app is closed. The 7-minute notification burst is the fallback while the app is closed.

### 3.9 Alarm sound playback and looping

`src/lib/sound.ts` holds one module-level `AudioPlayer` (`expo-audio`). `startSound(sound, ramp, loud)`:

- `setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: loud ? "doNotMix" : "mixWithOthers" })` (errors ignored).
- creates a player from `soundSource(sound)` (bundled `require` id or `{ uri }` for custom), sets `loop = true`, `volume = loud ? 1 : ramp ? 0.12 : 0.9`, plays.
- if `ramp && !loud`, a 900 ms interval raises volume by 0.06 up to 1.0 (about 13 seconds), then clears itself.

`stopSound()` clears timers, pauses and removes the player. `muteSound()`/`unmuteSound()` store and restore the volume (used by the mic mission). `previewSound(sound)` plays 3.2 s and resets its stop timer on every new preview. `startAmbient(sound)` plays the calm track looping at volume 0.45.

iOS background audio is declared (`UIBackgroundModes: ["audio"]`); Android foreground-service permissions are declared in `app.json`, but **no foreground-service code exists in JS** — the background behaviour relies on expo-notifications and expo-audio only.

### 3.10 Snoozing

`Ringing` shows a Snooze button only when `snoozeLimit > 0` and `snoozeUsed < snoozeLimit`, labelled `Snooze {snoozeMin} min · {left} left`. `onSnooze` (in `Shell`) pushes `{ id, at: Date.now() + snoozeMin*60_000, ring, used: snoozeUsed + 1 }` into `state.snoozes`, closes the ring, stops the sound, bumps `syncTick`. The 1-second effect picks the first snooze with `at <= now`, removes it, sets `snoozeUsed`, and re-opens `Ringing` with the same payload and a new id. `snoozeUsed` is reset on completion, on a new alarm firing and on wake-check expiry. `toRing` carries the alarm's `snoozeMin/snoozeLimit`, so each snooze round shows the right remaining count. If `snoozeMin === 0`, the editor also allows `snoozeLimit` to be set, but `canSnooze` requires `snoozeLimit > 0` only — a snooze with 0 minutes would re-ring at once; the editor's "Snooze length Off" hides the limit chips with opacity but does not clear the limit. Minor edge case.

### 3.11 Dismissing alarms

An alarm is dismissed only by `completeRing()` after every mission is solved:

- stops the sound,
- `addWakeLog(ring.missions)` (one WakeLog per day),
- disables a one-time alarm,
- if `ring.kind === "alarm" && ring.wakeCheck`, pushes a `WakeCheck` at `Date.now() + checkDelay * 60_000` with a copy of the ring,
- resets `snoozeUsed`, clears `ring`, bumps `syncTick` (re-schedules phone notifications).

There is no "dismiss" or "stop" button. Hardware Back is blocked while `ring` is set (`BackHandler` listener returning `true`).

### 3.12 Missions: selection, execution, validation

- Selection: in `AlarmEditor`, `draft.missions` (1–2 free, up to 5 Pro). The Onboarding walkthrough picks one mission. Timers ring with `missions: ["math"]` hard-coded.
- Execution: `Ringing` renders `missions[index]` one at a time inside a `ScrollView`; a 620 ms "Mission done ✅ / Next one…" flash separates them. Each game gets `difficulty` and `onSolved`. `solvedRef` guards against double calls. After the last mission, `onComplete()` runs.
- Validation: each game validates its own win condition and calls `onSolved()` only when met. There is no server-side or cross-check validation. Sensor missions have tap fallbacks (see §4) that **can** be used to bypass the sensor.
- If `ring.missions` is empty, `Ringing` falls back to `["math"]`.

### 3.13 Wake-up checks

`WakeCheckOverlay` is a full-screen `Modal` (`onRequestClose` is a no-op). `Shell` picks the first `state.checks` with `at <= now` and renders the overlay with a key of the check id. It shows the chosen quote from `QUOTES` (50 lines, 10–15 words), a 120-second countdown, a text field (auto-checks as you type via `quotesMatch`), an "I typed the line" button, and a "Skip the wait and ring again now" test link. `quotesMatch` lowercases, strips non-alphanumerics, collapses spaces. Success → `onAwake` removes the check. Timeout or the test link → `onExpired` removes the check and re-opens `Ringing` with **all missions** again. While a check is active, the alarm/timer/snooze effects are paused, and Back is not specially blocked on the Modal (Android back closes a Modal only via `onRequestClose`, which does nothing here).

### 3.14 Notification interaction

- Tapping an alarm notification opens the ring screen (see §3.8).
- Tapping a **timer-end** notification does nothing special (it has no alarmId); opening the app shows the ring screen because the timer effect sees `endsAt <= now`.
- The panel notice ("Focus timer · ends HH:MM") is informational.

### 3.15 Known Android limitations and edge cases

- No full-screen intent over the lock screen. The alarm notification is a normal high-priority notification.
- No block of the Home button, no kiosk mode, no uninstall guard.
- No boot receiver: after a reboot, alarms do not ring until the app is opened once.
- Closed-app ringing is a notification burst, not the mission screen. Missions appear only after the user taps the notification.
- Only 6 nearest alarms and 40 classes get scheduled notifications. A burst is 10 notifications per alarm, so a phone could hold many pending notifications.
- `cancelAllScheduledNotificationsAsync()` also cancels any unrelated scheduled notifications; the timer end and timer notice are scheduled again right after.
- The timer-end notification uses **no fixed identifier** on purpose (a matching identifier would replace the panel notice before it shows).
- The panel notice shows a fixed end time, not a live countdown.
- After a closed-app timer end, the stale notice can remain in the panel until the next app sync; the app dismisses it on the next `syncTimerNotice`.
- If the app is closed when the timer ends, the notification fires; when the app is then opened, the timer effect also opens the in-app ring screen with the "Time's up" timer payload.
- Battery optimisation / OEM task killers can delay or drop notifications; Help FAQ tells users to set Battery → Unrestricted.
- Android exact-alarm permission (`USE_EXACT_ALARM`/`SCHEDULE_EXACT_ALARM`) may need to be allowed by the user on some devices ("Alarms & reminders").
- `sticky`/`autoDismiss` are passed in notification content and exist in the SDK 58 types, but their actual effect on the device was not verified.
- Silent mode / Do Not Disturb: `bypassDnd: true` is set on alarm channels, not verified on hardware.

### 3.16 What works reliably vs. what is unverified

| Behaviour | Status |
| --- | --- |
| Alarm editor, presets, missions, difficulty, snooze settings, sound preview, save/delete | [VERIFIED] in web build (typecheck + browser) |
| In-app firing and ring screen logic | [VERIFIED] logic reads correctly; actual firing tested in the browser only via "Ring test" / timer end |
| Alarm sound loop, ramp, loud mode, vibration | [CODE ONLY] — web preview has no reliable audio |
| Closed-app notification burst | [CODE ONLY] — built into APK, never seen on a phone from this environment |
| Notification tap → ring screen | [CODE ONLY] |
| Wake-up check overlay | [VERIFIED] in web browser (timer/expiry logic), not on device |
| Reboot behaviour | [NOT VERIFIED]; code has no boot handling |
| Snooze while app closed | [NOT IMPLEMENTED] (in-app only) |

---

## 4. Missions and audio

### 4.1 Mission catalog (17 missions)

Defined in `src/missions/catalog.ts` (`MISSIONS`, `MISSION_MAP`, `FREE_MISSION_LIMIT = 2`, `PRO_MISSION_LIMIT = 5`, `MAX_SELECTED = 5` (unused), `missionLimit(pro)`). `MissionGame` in `src/games/index.tsx` maps id → component. Every mission receives `{ difficulty: 1|2|3, onSolved }` and renders inside `GameFrame`. All games live under the fixed light `GAME_THEME` palette.

| # | id | Name | Purpose / how it is solved | Implementation | Win condition / verification | Deps & permissions | Hardware |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `math` | Math Sprint | Solve two sums | `textGames.tsx` `MathSprint`, number pad | Two correct answers in a row; wrong answer → new sum | none | none |
| 2 | `memoryGrid` | Light Grid | Repeat a lit tile pattern | `visualGames.tsx` `MemoryGrid` | 3 rounds in a row | none | none |
| 3 | `shake` | Shake It | Shake the phone | `bodyGames.tsx` `ShakeIt` | target = 12 + difficulty×6 shakes (18/24/30); accelerometer force > 1.6 with 140 ms debounce | `expo-sensors` Accelerometer | accelerometer. Fallback: "Tap to count" button / "Sensor not working? Tap here" always visible |
| 4 | `walk` | Walk It | Walk steps | `bodyGames.tsx` `WalkIt` | target = 12 + difficulty×8 steps (20/28/36) | `expo-sensors` Pedometer; Android `ACTIVITY_RECOGNITION`; runtime `Pedometer.requestPermissionsAsync()` | step counter. Fallback: "Tap to count steps" (+2 per tap) when sensor unavailable/denied/web |
| 5 | `scream` | Scream It | Shout loudly | `bodyGames.tsx` `ScreamIt`; `useAudioRecorder` LOW_QUALITY + metering | target = 1400 + difficulty×500 ms of "loud" (db > -24); meter polls every 160 ms | `expo-audio` recorder; `RECORD_AUDIO` permission; runtime `requestRecordingPermissionsAsync()` | microphone. Alarm is muted (`muteSound`) while playing. Fallback: 10 taps on "Tap to skip (n)" |
| 6 | `tapFrenzy` | Tap Frenzy | Tap pad fast | `bodyGames.tsx` `TapFrenzy` | target = 18 + difficulty×6 taps | none | none |
| 7 | `typing` | Type It | Type a sentence exactly | `textGames.tsx` `TypingTest` | exact text match (per catalog "The alarm stops only on an exact match") | none | none |
| 8 | `patternRecall` | Colour Echo | Echo a growing colour pattern | `visualGames.tsx` `PatternRecall` | pattern length grows each round | none | none |
| 9 | `reaction` | Reaction Tap | Tap when red turns green | `visualGames.tsx` `ReactionTap` | fast tap after green; early tap restarts round | none | none |
| 10 | `scramble` | Word Scramble | Unscramble a word | `textGames.tsx` `WordScramble` | correct word typed; hint = first letter | none | none |
| 11 | `emojiPairs` | Emoji Pairs | Find matching emoji pairs | `visualGames.tsx` `EmojiPairs` | all pairs matched | none | none |
| 12 | `colorTrap` | Colour Trap | Tap ink colour, not the word | `visualGames.tsx` `ColorTrap` | 5 correct in a row | none | none |
| 13 | `numberOrder` | Number Order | Tap 1→9 in order | `textGames.tsx` `NumberOrder` | all in order; wrong tap restarts | none | none |
| 14 | `oddOneOut` | Odd One Out | Find the different tile | `visualGames.tsx` `OddOneOut` | grid grows with each correct find | none | none |
| 15 | `digitMemory` | Digit Memory | Remember then type digits | `textGames.tsx` `DigitMemory` | exact digits typed | none | none |
| 16 | `spellIt` | Spell It | Spell the picture word | `textGames.tsx` `SpellIt` | correct spelling, first letter hint | none | none |
| 17 | `cardPairs` | Card Pairs | Turn over 4 matching pairs | `visualGames.tsx` `CardPairs` | all four pairs found | none | none |

`MissionPreview.tsx` is an animated self-playing demo (no input) shown in the mission pop-up in `AlarmEditor`, `Onboarding` and the editor's mission sheet. It uses a shared `Animated` sway loop; it does not use sensors or sound.

Source files `textGames.tsx`, `visualGames.tsx` were not read line by line for this handoff; the win conditions above are taken from `catalog.ts` (`how` text) and `index.tsx`. Verify exact thresholds in those files before changing them.

### 4.2 Sound system

- `src/lib/sounds.ts`
  - `SoundCategory = "Alarms" | "Trending" | "Memes" | "Lo-fi" | "Soft" | "Nature" | "Study" | "My sounds"`.
  - `SOUNDS: SoundInfo[]` — **50 bundled sounds**: 8 Alarms (siren, beeps, chime, dawn, klaxon, buzzer, pulse, rampage), 8 Trending (phonk, neon, hyper, lofi, synthwave, drop, glitch, arcade), 6 Memes (airhorn, nokia, duck, boing, fail, robot), 4 Soft alarms (marimba, harp, softbell, piano), 20 calm music tracks in Lo-fi / Soft / Nature / Study (first of each is free, the other 16 are `pro: true`), plus 4 older nature sounds (birds, rain, waves, wind, not Pro). Each has `id`, `name`, `hint`, `category`, optional `pro`.
  - `FREE_MUSIC` maps category → free track id. **It is exported but not used anywhere**; locks come from the `pro` flag on `SoundInfo`.
  - `SOURCES` maps ids to `require("../../assets/sounds/<id>.wav")` (50 entries).
  - Custom sounds: `CUSTOM_PREFIX = "custom:"`, `setCustomSoundList(list)` fills a module-level registry (called from `Shell`), `customSoundId(id)`, `soundSource(id)` returns a bundled asset number or `{ uri }` (falls back to `siren` for an unknown id), `soundInfo`/`soundName` fall back to the first sound, `soundLocked(id, pro)`, `soundGroups()` (bundled groups + "My sounds" when non-empty), `notifySoundFile(id)` (§3.5).
- Assets: `assets/sounds/` has **50 `.wav` files**, generated offline by `node scripts/make-sounds.mjs` and `node scripts/make-music.mjs` (pure Node, writes WAV buffers; no downloads at runtime).
- Playback: `src/lib/sound.ts` (§3.9). There is a single global player; starting any sound stops the previous one.

### 4.3 Custom sounds

`src/lib/pickSound.ts`: `expo-document-picker` (`type: "audio/*"`, `copyToCacheDirectory: true`) → `{ id: "custom:<id>", name (max 28 chars), uri }`, stored in `settings.customSounds` and added to the in-memory registry by `Shell`. Limits: the URI points into the app **cache**, so the OS may clear it and the file will then not play; a custom sound cannot be used by Android notification channels, so closed-app reminders use a bundled sound; custom sounds can be removed in the editor or in Settings → My sounds (removing the currently selected sound resets the draft to `siren` in the editor only; existing alarms keep the stale id until edited).

### 4.4 Preview playback

- Editor sound list: `previewSound(id)` on tap (3.2 s, timer resets on each new tap).
- Onboarding music step: same preview.
- Music panel in the running timer: selects the track; actual playback follows the timer (see §5.5). In 1.7.0 the Timer setup screen no longer plays audio; it only picks the track and toggles "Music on with timer".

---

## 5. Timer and focus system

### 5.1 State and countdown

`TimerState` in the store: `total`, `endsAt`, `pausedLeft`, `method`, `phase`, `round`, `theme`. Remaining time is derived: `endsAt !== null ? max(0, endsAt - Date.now()) : (pausedLeft ?? 0)` (`timerRemaining` in App.tsx). Nothing ticks in the state; `FocusTimer` re-renders on the parent's 1-second `now` update. `formatTimer` prints `MM:SS` or `H:MM:SS`. `total === 0 && endsAt === null && pausedLeft === null` means idle.

### 5.2 Start, pause, resume, stop

- **Start** (`TimerScreen` `onStart(seconds, methodId)`): `setTimer({ total: seconds*1000, endsAt: Date.now() + seconds*1000, pausedLeft: null, method, phase: "focus", round: 1, theme: current theme })`. `timerActive` becomes true and `Shell` renders `FocusTimer` full screen instead of the tab UI (tab bar hidden).
- **Pause** (`FocusTimer` `onPause`): `pausedLeft = max(0, (endsAt ?? now) - now)`, `endsAt = null`.
- **Resume** (`onResume`): `endsAt = now + pausedLeft`, `pausedLeft = null`.
- **Stop** (`onStop`, the × button or "End"): resets to `EMPTY_TIMER` keeping `theme`.
- Starting with 0 seconds is ignored. Timer length picker: wheels/typing for hours 0–12 and minutes 0–59, presets 5/10/15/25/45/60. No seconds can be picked.

### 5.3 Focus methods and break cycles

`src/lib/timerMethods.ts`:

| id | Name | focus | rest | rounds | Pro |
| --- | --- | --- | --- | --- | --- |
| classic | Classic | 0 (free length) | 0 | 1 | no |
| pomodoro | Pomodoro | 25 | 5 | 4 | yes |
| fiftytwo | 52 / 17 | 52 | 17 | 3 | yes |
| ultradian | Ultradian 90 | 90 | 20 | 2 | yes |
| study | Study 45 | 45 | 10 | 4 | yes |
| deep | Deep 120 | 120 | 25 | 2 | yes |

Picking a method sets the wheels to its focus length. The timer effect in `Shell` (runs when `now >= endsAt` and no ring/check):

1. If phase is `focus`, `addFocus(total / 60_000)`.
2. If the method has `rest > 0 && rounds > 1` and `phase === "focus" && round < rounds` → switch to `rest`: `total = rest*60_000`, `endsAt = now + rest*60_000`, `pausedLeft = null`.
3. Same for `rest` → back to `focus`, `round + 1`, `endsAt = now + focus*60_000`.
4. Otherwise the session is done: timer reset to `EMPTY_TIMER` (theme kept), `snoozeUsed = 0`, and `setRing({ kind: "timer", title: "Time's up", label: "Your timer finished", sound: "beeps", missions: ["math"], difficulty: 2, snoozeMin: 0, snoozeLimit: 0, ramp: false, loud: true, wakeCheck: false, checkDelay: 3 })`.

So a finished timer ends with a **Math mission ring screen**; it logs a wake-up (`addWakeLog`) like an alarm, and it adds focus minutes only when a focus phase completes.

### 5.4 Timer notifications

- Running: `showTimerNotice` schedules a low-importance, silent, sticky notification with fixed id `TIMER_NOTICE_ID = "restuder-timer-running"` and a DATE trigger 700 ms in the future (so it lands after the sync). Title `Focus timer · ends HH:MM` (or `Break timer · ends HH:MM`), body "Restuder Alarm keeps the timer running when the app is closed.".
- Paused: same id, title `Timer paused · M:SS left`, body "Tap to open Restuder Alarm and resume.".
- Off: `dismissTimerNotice()` dismisses and cancels that id.
- Before each state, `syncTimerNotice` always calls `dismissTimerNotice`.
- End: if `endsAt` is in the future, `scheduleTimerEnd(endsAt)` schedules one notification, title "Timer finished · Restuder Alarm", body "Your focus block is done. Tap to close it and see your day.", sound `beeps.wav`, channel `alarm-beeps`, MAX priority, sticky, no fixed identifier.
- Which channel id is used: `alarm-beeps` even if the user picked another sound.
- Re-sync points: start, pause, resume, stop, phase change, theme change not needed (not in signature), `syncTick`.

### 5.5 Music synchronization

- `musicOn` is a React state boolean in `Shell`, **not persisted** (resets to off on every app start). The track id is persisted in `settings.focusMusic`.
- `ambientSong` ref holds the playing track id. The effect `[musicOn, timerPaused, ring, musicId, state.timer.endsAt]`:
  - if `ring` → clear ref (the ring screen owns audio).
  - else if `musicOn && state.timer.endsAt !== null && !timerPaused` → if the ref differs from `musicId`, set it and `startAmbient(musicId)`.
  - else if the ref is not null → clear it and `stopSound()`.
- Therefore: music starts on Start and Resume, stops on Pause, on End, on timer completion (including when the ring opens), and never plays on the setup screen. Changing the track while running restarts ambient with the new track. Toggling music off while running stops it. Toggling on while running starts it immediately.
- `FocusTimer` shows "♪ Music" with a pulsing dot when `musicPlaying` (`musicOn && !timerPaused`), and a music panel (`MusicPanel`) to pick a track, play/pause (the same `musicOn` toggle) and open Pro.
- **Gap:** if the timer is paused for a long time and the app is closed/reopened, `musicOn` resets to false, so music will not resume on Resume until the user turns it on again in the running timer's music panel (the setup screen toggle sets it before Start).

### 5.6 Timer themes

`src/lib/timerThemes.ts`: `ink` (free), plus Pro `aurora`, `sunset`, `mint`, `mono`, `linen`. Each has a 3-stop gradient, text/soft/accent/track colours, `clock: "bold" | "thin"`, `buttonText`, `lightBar`, `pro`. The selected look is stored in `state.timer.theme` and can be changed in Settings, TimerScreen, or from the running timer's "Theme" panel. `FocusTimer` lays out a 60-tick `Dial` ring sized from the window (min of width−64, height×0.4, 300) with the clock text scaled from the dial, phase label (FOCUS / BREAK / PAUSED), end time ("Ends at HH:MM"), Pause/Resume, Theme, End.

### 5.7 Background execution

The timer is timestamp-based (`endsAt`), so reopening the app shows the right remaining time. While the app is closed, JS does not run: phases do not advance, the finished-phase ring screen does not open, and the Android timer-end notification is what reaches the user. On reopen, the effect processes the overdue `endsAt` (advances one phase or ends). Multiple overdue phases are not replayed in a loop; each reopen advances at most one step (the effect re-runs as state changes, so it can cascade in successive ticks).

### 5.8 Timer completion and the alarm system

The timer end uses the same `Ringing` screen and mission system as an alarm, with a fixed `RingPayload` (beeps sound, math mission, no snooze, loud, no check). It does not create `WakeCheck`s and is not disabled like a one-time alarm. It calls `addWakeLog(["math"])`. Its wake entry counts in the streak, morning report and leaderboard.

---

## 6. Other features

### 6.1 School timetable and class reminders — [VERIFIED]

- Data: `state.timetable: ClassEntry[]`, actions `saveClass`, `deleteClass`, `toggleClass`.
- `TimetableScreen` (rewritten in 1.7.0) uses only props `entries, onSave, onDelete, onToggle`. It has: a "Next class" card (time, room, "in X", "Open day"), a day strip with class counts and dots, today's list with a "NOW" line, "N free before this class" gap hints for gaps ≥ 60 min, a **Copy day** modal that copies all classes of one day to another day (new ids via `id()` + `newClass()`-style clone), a week board with bars per day, a mini-stat row (On / Busiest / Earliest / Reminders), flash messages, empty-state fast-start chips, an editor sheet with subject chips and colour tones per subject, and a colour rail per class. Day 0 = Sunday.
- Reminders: `nextClassReminder(entry, from)` in `notifications.ts` finds the next occurrence within 7 days, subtracts `remindBefore` minutes, and schedules one notification on channel `alarm-chime` with `HIGH` priority and a chime sound: title `"<Subject> at HH:MM"`, body `"Starts in N min · Room X"` or `"Class starts now · Room X"`. Up to 40 entries. Only one reminder per entry (next occurrence), rebuilt on each sync. Reminders are scheduled notifications, so they work when the app is closed, subject to Android permissions; **not verified on hardware**.
- No link to the timetable from the alarm system (classes do not ring a mission screen).

### 6.2 Insights and morning reports — [VERIFIED] (derived entirely from local logs)

`InsightsScreen({ log, alarms, focusLog })` computes: today status (up or not, next alarm countdown), current streak (`streakFrom`: a missing today does not break the streak until the day ends), best streak, this week's wake-ups, plan met % (wake-ups ÷ days in the last 7 on which an enabled alarm was scheduled), a 7-day strip with wake times, week-over-week trend, average and earliest wake time this week, most used mission, up to 3 advice lines, recent wake-ups (last 6), and a button that opens `Leaderboard`. No server, no AI.

### 6.3 Login and authentication — [PARTIAL — demo/mock]

`LoginScreen`:
- "Continue with Google" is a **button with a hard-coded fake account** `{ name: "Restuder User", email: "user@gmail.com", method: "google" }`. No Google SDK, no OAuth.
- One field for email or phone: the first character picks the mode (digit → phone, 10 digits max; letter → email). Validation is a regex / length check only. Any valid-looking email or 10-digit number creates a local `Account`. No verification, no password, no token, no server.
- Test code `101` signs in as `{ name: "Test user", email: "test@restuder.app", method: "test" }`.
- The terms box must be ticked first (`acceptedTerms`), otherwise an error is shown. The Terms modal can be opened from the screen.
- The screen says "Sign-in is a demo in this build. Nothing leaves your phone."
- `setAccount(null)` on sign-out keeps all alarms and other data; the login screen shows again.

### 6.4 Onboarding — [VERIFIED]

`Onboarding({ pro, onDone, onSkip, onUpgrade })`: 5 steps — Time (TimeWheel), Repeat (Once / Weekdays / Every day), Mission (all 17 chips; tapping opens a sheet with `MissionPreview`, the `how` text, and "Use this mission"), Music (sound category chips + track list, tap previews, Pro locks), Set (name the alarm, summary, "Set my alarm"). "Skip" calls `finishOnboarding()`. Finishing creates an alarm at the chosen time with `difficulty: 2, snoozeMin: 5, snoozeLimit: 2, ramp: true, wakeCheck: true, checkDelay: 3, wakeQuote: "q1"`, saves it, marks onboarded, tab = alarms. The walkthrough only runs when `state.account` exists and `!state.onboarded`.

### 6.5 Terms and conditions — [PARTIAL — draft text]

`TermsScreen` shows `TERMS` (10 sections: about, account, "Alarms are a tool, not a promise", Pro plans, content, acceptable use, music, privacy, changes, contact `support@restuder.app`), header "Version 1.0 · December 2026 · draft". The comment in the file says to replace it with a lawyer's version before store release. It can show an "I accept the terms" button when `onAccept` is passed (used from LoginScreen).

### 6.6 Pro features and premium restrictions — [PARTIAL — local flag, no billing]

- `settings.pro` is a boolean unlocked by `ProModal.onUnlock()` → `setSettings({ pro: true })`. **No Google Play Billing, no purchase, no restore, no expiry.** The modal states this.
- `ProModal` shows a Free vs Pro table generated from the real constants (missions per alarm 2 vs 5, wake games 2 vs 17, calm music 4 vs 20, focus methods 1 vs 6, timer looks 1 vs 6, alarm sounds free set vs all 50, themes 4 vs 4, quotes yes/yes, timetable yes/yes, ads none/none) and plans: Monthly ₹149, Yearly ₹1,499 ("you save ₹289", default selected). The "Go Pro" button unlocks Pro and shows the native alert (silent on web).
- What Pro actually unlocks in code: more than 2 missions per alarm (up to 5), Pro sounds (`soundLocked`), Pro music tracks, Pro focus methods, Pro timer looks. Themes, quotes, timetable are not gated.
- "Free set" for sounds is not a single list: any sound without `pro: true` is free.

### 6.7 Leaderboard — [PARTIAL — on-device only]

`Leaderboard({ visible, log, focusLog, onClose })` is a modal opened from `InsightsScreen`. It ranks the last 7 days by points: a wake-up = 10 points, +5 if at or before 07:00; every 10 focus minutes = 1 point (floor). Shows weekly total, breakdown, streak, the 7 ranked days with medal/number and time, a "How points work" card, and a note that a board with other people needs a server. There is no cloud, no other users, no names.

### 6.8 Settings

`SettingsScreen` (props from Shell): account card with Sign out; App theme picker with 4 previews; Timer look chips (Pro locks); Free/Pro card with "See Pro"; "My sounds" list with Remove; Vibration switch; "Ring test" (`simulateRing`: siren, math, difficulty 1, snooze 5×1, loud, no check) and "Test reminder" (`sendTestNotification(10)`); three info lines; Help & FAQ / About links; Terms link; version footer `Restuder Alarm · v1.7.0 · native build`. Modals: `TermsScreen`, `HelpScreen`, `AboutScreen`.

### 6.9 Themes and customisation — [VERIFIED]

- App themes (`src/theme.ts`, `THEMES`): `midnight` (dark blue/mint), `ember` (warm charcoal/copper), `ivory` (light warm paper/bronze), `aurora` (violet/teal/rose). `ThemeContext` default is Midnight; `Shell` provides the active theme; `StatusBar` style follows `isDark`. `GAME_THEME` is a fixed light palette for mission panels. The comment above `THEMES` still says "Three premium themes" — stale comment.
- Timer looks: 6 (§5.6).
- The `userInterfaceStyle` in `app.json` is `"automatic"` but the app's own theme is manual (Settings).
- Timetable colours are per subject name in `TimetableScreen` (`TONES`).

### 6.10 Help & FAQ, About — [PARTIAL]

`HelpScreen`: `SUPPORT_EMAIL = "support@restuder.app"` (a **placeholder address** that is not confirmed to exist or be monitored — the project owner has not supplied a real one), 7 FAQ accordion entries (missed alarm, closed-app alert, timer when closed, sensor missions, uninstall, data, Pro), "Email support" and "Send feedback" buttons that open `mailto:` links with prefilled subjects/bodies. `AboutScreen`: story text, motive, "Write a review" button that opens a `mailto:` with the review template (not a Play Store review flow). Both use `Linking.openURL` and swallow errors.

---

## 7. Development environment and builds

### 7.1 Versions (from `package.json`, `package-lock.json`, and the build machine)

| Item | Version |
| --- | --- |
| Expo SDK | `expo` 58.1.5 (declared `~58.1.5`); Expo CLI 58.1.27 |
| React Native | 0.88.2 (New Architecture enabled: `newArchEnabled: true`) |
| React / React DOM | 19.3.0 |
| TypeScript | 6.0.3 (declared `~6.0.3`), `strict: true` |
| Node.js (build env) | v24.22.1 (not pinned in the repo; no `.nvmrc`/`engines`) |
| EAS CLI | `npx eas-cli@latest`, `cli.version >= 16.0.0` |
| Lockfile | `package-lock.json`, lockfileVersion 3, 527 packages |
| npm package version | `package.json` says `"1.0.0"` (stale; the app version lives in `app.json` and `src/lib/version.ts` = 1.7.0) |

### 7.2 Dependencies

Runtime (`dependencies`):
`@expo/metro-runtime ~58.0.19`, `@react-native-async-storage/async-storage 2.2.0`, `expo ~58.1.5`, `expo-audio ~58.0.12`, `expo-device ~58.0.5`, `expo-document-picker ~58.0.5`, `expo-haptics ~58.0.8`, `expo-linear-gradient ~58.0.4`, `expo-notifications ~58.1.12`, `expo-sensors ~58.0.5`, `expo-status-bar ~58.0.6`, `react 19.3.0`, `react-dom 19.3.0`, `react-native 0.88.2`, `react-native-safe-area-context ~5.11.1`, `react-native-web ^0.21.4`.

Dev (`devDependencies`): `@types/react ~19.3.0`, `typescript ~6.0.3`.

Notable absences: no navigation library, no Redux/Zustand, no date library, no UI kit, no i18n, no test framework, no ESLint config despite AGENTS.md mentioning lint.

`expo-device` is installed but not imported anywhere in `src` (unused dependency as far as this inspection shows).

### 7.3 Android configuration (`app.json`)

- `name: "Restuder Alarm"`, `slug: "restuder-alarm"`, `version: "1.7.0"`, `orientation: "portrait"`, `scheme: "restuder"`, `userInterfaceStyle: "automatic"`, `newArchEnabled: true`.
- `android.package: "com.restuder.alarm"`, `android.versionCode: 9`, `predictiveBackGestureEnabled: false`.
- `android.permissions`: `VIBRATE`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `HIGH_SAMPLING_RATE_SENSORS`, `android.permission.RECORD_AUDIO`, `android.permission.MODIFY_AUDIO_SETTINGS`, `android.permission.FOREGROUND_SERVICE`, `android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `android.permission.ACTIVITY_RECOGNITION`.
- Adaptive icon (background `#170F22`, foreground/background/monochrome images), splash `#170F22` `contain`.
- `ios.bundleIdentifier: "com.restuder.alarm"`, `supportsTablet: true`, `infoPlist.UIBackgroundModes: ["audio"]` (iOS was never built).
- `web`: favicon, `bundler: "metro"`.
- `plugins`: `expo-audio`, `expo-sensors`, `["expo-notifications", { sounds: ["siren.wav","beeps.wav","chime.wav","dawn.wav"] }]`.
- `extra.eas.projectId: "4cb07db3-7680-47c9-a6f9-6d1731e345c1"`, `owner: "iamdeaths-team"`.
- `minSdk` 24 comes from Expo SDK 58 defaults (observed in the built APK manifest).

### 7.4 EAS configuration (`eas.json`)

```json
{
  "cli": { "version": ">= 16.0.0", "appVersionSource": "local" },
  "build": {
    "preview":    { "distribution": "internal", "android": { "buildType": "apk" } },
    "production": { "android": { "buildType": "app-bundle" } }
  },
  "submit": { "production": {} }
}
```

`appVersionSource: "local"` means the version and `versionCode` come from `app.json` and must be bumped by hand. `EAS_NO_VCS=1` is needed when the folder has uncommitted files (it did for every build so far).

### 7.5 How to run, build and install

```bash
cd restuder
npm install                 # or npm ci, from the lockfile

npx tsc --noEmit            # typecheck (passed, 0 errors, at 1.7.0)
npx expo start              # dev server (press a for Android, w for web)
npx expo export --platform web   # static web build into dist/ (passed at 1.7.0)

# APK (preview profile, internal distribution)
EAS_NO_VCS=1 npx eas-cli@latest build --platform android --profile preview [--non-interactive] [--no-wait]

# Play Store AAB (production profile) — never run so far
EAS_NO_VCS=1 npx eas-cli@latest build --platform android --profile production
```

- `EXPO_TOKEN` is needed as an environment secret/variable for EAS builds. It is stored as a project secret in the Freebuff environment; it is **not** in the repo. Also needed by the EAS owner account (`iamdeaths-team`).
- Checking a build: `EAS_NO_VCS=1 npx eas-cli@latest build:view <id> --json`, then download the artifact URL with `curl -L -o restuder-alarm-<ver>.apk <url>`. APK checks used: `unzip -t`, `APK Sig Block 42` presence, `pyaxmlparser` for package/version/versionCode/minSdk, and grep of the JS bundle for new strings.
- Install: open the build link on the phone (or copy the APK), allow "Install unknown apps" for the browser, open the APK, install. For the notification burst: allow notifications and "Alarms & reminders", and set the app's battery to Unrestricted.
- Local builds (`npx expo run:android`) were never attempted; no Android SDK/emulator exists in this environment.
- `scripts/make-sounds.mjs` and `scripts/make-music.mjs` regenerate assets in `assets/sounds` with plain Node (`node scripts/make-sounds.mjs`, `node scripts/make-music.mjs`). Re-running them overwrites the WAVs; the exact files in the APK came from them.

### 7.6 AGENTS.md and project instructions

`AGENTS.md` is the Expo agent-cli template. Key points:

- Check current Expo docs before using an SDK API (`npx @expo/agent-cli docs:search <query>`); don't trust training data.
- It says: "Use **Expo Router** for all navigation. Routes live in `src/app/`" and "Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`." **The project does not use Expo Router.** There is no `src/app/`, no `expo-router` dependency; navigation is the manual tab state in `App.tsx`. Treat that section as template text, not as the actual architecture. If a future developer introduces Expo Router, that is a major refactor, not a fix.
- Use EAS Build/Submit/Update via `npx eas-cli@latest`.
- Never create or edit `android/` or `ios/` by hand; configure in `app.json` and config plugins.
- Install packages with `npx @expo/agent-cli install <package>`, not `npm install` (this was followed for SDK packages; the current versions are SDK-compatible).
- Before declaring work done: `npx @expo/agent-cli typecheck` and `npx @expo/agent-cli lint`. In practice only `npx tsc --noEmit` and `npx expo export --platform web` were run; lint was never run (no lint config is present).
- `BUILD.md` adds: `EAS_NO_VCS=1` is required, and lists what to test on a phone.

---

## 8. Current project status

### 8.1 Is 1.7.0 the current state?

Yes. `app.json` version `1.7.0` / `versionCode 9`, `src/lib/version.ts` `APP_VERSION = "1.7.0"`, `BUILD.md` "Last build" 1.7.0, and the built APK `restuder-build/restuder-alarm-1.7.0.apk` (81,525,484 bytes) reports package `com.restuder.alarm`, version 1.7.0, code 9, minSdk 24, signed. Build ID `0517ed82-ba0f-4061-bc3f-5e794bc8f09f`, artifact https://expo.dev/artifacts/eas/_KYYkbGbFyaJ5n-OIr7zNLB2Eb3iL4P66ioAkp0X8Cs.apk.

### 8.2 Uncommitted / unfinished changes

- **Everything is uncommitted.** The git repository at the workspace root has only two commits ("Initial cloud project", "Import cloud project files") that predate the `restuder/` app; `git status` shows `restuder/` as untracked (`?? restuder/`). There is no git history for rounds 1.0.0–1.7.0. The change history exists only in `BUILD.md` and `CHANGES-1.7.0.md`.
- Working tree contains generated folders that are ignored (`node_modules/`, `dist/`, `.expo/`). APKs live outside the app folder in `restuder-build/`.
- No code is half-written. Every screen compiles. The only "unfinished" parts are the inherent limits listed below (demo sign-in, demo Pro, native items not built).

### 8.3 Tests executed and results

No automated tests exist (no test files, no test runner).

Checks run for 1.7.0 and their results:

- `npx tsc --noEmit` → exit 0, no errors.
- `npx expo export --platform web` → exit 0.
- Web build served on port 3000 and tested by hand in a cloud browser (Playwright):
  - timetable: added a class (Science, Room B12) via the editor → "Next class" card showed time, room and countdown; NOW line appeared; save flash showed; Copy day to Friday reported "Copied 1 class to Friday."; copy sheet grammar read correctly;
  - timer setup: "Music off with timer" + note shown; toggle → "Music on with timer"; Start 25:00 → full-screen timer with "♪ Music"; Pause → PAUSED; Resume → FOCUS; End → setup;
  - Settings footer showed "v1.7.0".
- APK static checks: `unzip -t` OK, `APK Sig Block 42` present, manifest values as above, JS bundle contains the new strings (`Focus timer`, `Copy day`, `Next class`, `notification panel`).
- Earlier rounds had similar typecheck + web export + browser checks; no round was tested on a phone from this environment.

### 8.4 Features that remain incomplete

- Full-screen alarm over the lock screen — [NOT IMPLEMENTED] (needs native foreground-service / full-screen-intent code).
- Home-button block / kiosk — [NOT IMPLEMENTED].
- Uninstall guard (device admin) — [NOT IMPLEMENTED].
- Real reels/social-app blocker — [NOT IMPLEMENTED] (no usage-access code).
- Cloud leaderboard / other users — [NOT IMPLEMENTED].
- Real accounts (Google/email/phone auth) — [NOT IMPLEMENTED]; local demo only.
- Real payments/Play Billing for Pro — [NOT IMPLEMENTED]; local demo unlock.
- Cloud sync/backup — [NOT IMPLEMENTED].
- Live countdown in the panel notice — [NOT IMPLEMENTED]; the notice shows the end time.
- Boot-time rescheduling of alarms after a reboot — [NOT IMPLEMENTED].
- Snooze and wake-up check while the app is closed — [NOT IMPLEMENTED] (in-app only).
- Store release: Play Store listing, privacy policy, real Terms (current is a draft), real support email, signed AAB — [NOT IMPLEMENTED]; only internal APKs were built.
- iOS — never built; only a few iOS fields in `app.json`.

### 8.5 Known bugs, tech debt and limitations

Bugs / risky spots (from reading the code; none confirmed on a device):

1. `ScreamIt` depends on `recorder` (from `useAudioRecorder`) inside its start effect. If that hook returns a new object each render, the effect would restart the recorder repeatedly. **Suspected, not tested.**
2. `WalkIt` adds the `steps` value from `Pedometer.watchStepCount` as a delta. If the platform reports a cumulative count instead, the target would be reached too early. **Suspected, needs a device check.**
3. `snoozeMin` can be 0 while `snoozeLimit > 0` (the editor dims the limit chips but keeps the value), which would ring again immediately. Minor.
4. Timer end notification uses channel `alarm-beeps` regardless of the user's chosen sound. A finished timer always rings with `beeps`.
5. When a timer finishes while the app is closed, opening the app can show the "Time's up" ring screen after the notification already fired. Intended fallback, but may feel like a double ring.
6. `musicOn` is not persisted; after an app restart the timer can continue but music stays off until toggled again.
7. Wake check and snooze do not survive an app kill (state is persisted, but nothing evaluates them while JS is not running).
8. `cancelAllScheduledNotificationsAsync()` in every sync cancels and rebuilds everything; frequent syncs (e.g. every timer start/pause) briefly drop all pending notifications.
9. The Home screen's "THIS WEEK" tile shows `log.length` (the whole capped log, up to 90 days), not a 7-day count. Misleading label.
10. Home "streak" and "woke today" use `log[0]`; if two entries existed for the same day (should not happen because `addWakeLog` replaces the same date) it would still be fine, but the whole design assumes one entry per day.
11. `mergeState` does not validate mission ids or sound ids. `MISSION_MAP[mission].emoji` in `HomeScreen` will throw for an unknown mission id in saved data (e.g. after a future rename).
12. Unknown sound ids fall back to the first sound (`siren`) in `soundSource`, but an alarm whose sound was a removed custom sound will silently play the siren.
13. Custom sound URIs point into the cache; OS cache clearing breaks them. There is no file copy into permanent storage.
14. `package.json` version is still `1.0.0`.
15. `src/theme.ts` comment says "Three premium themes" but there are four.
16. `AGENTS.md` describes Expo Router, which the app does not use.
17. `FREE_MUSIC` and `MAX_SELECTED` are exported but unused; `expo-device` is an unused dependency.
18. `Ringing`: Back is blocked via `BackHandler` in `Shell`, but on the timer-end ring there is no way to dismiss without finishing a Math mission — by design, worth knowing.
19. No error boundary; a crash in one screen takes the app down.
20. `Notifications.addNotificationResponseReceivedListener` maps only `alarmId`; a tap on a timer-end or class reminder notification just opens the app.
21. `syncNotifications` is fire-and-forget with an empty catch; failures are silent. There is no logging, so device-side problems are hard to diagnose.
22. Stale panel notice after a closed-app timer end (documented in BUILD.md).

Technical debt:

- All app logic in one 639-line `App.tsx` (`Shell`). Splitting alarm/timer/ring orchestration into hooks would help testing but risks regressions; see §8.6.
- Many `any`-free but loosely typed props; `SoundId` and `MissionId` in saved data are not trusted at runtime.
- Several screens duplicate visual patterns (`Stat` in Insights vs cards in Timetable, repeated modal headers) rather than using `components/ui.tsx` helpers.
- No automated tests at all; verification is typecheck + web export + manual browser checks.
- No lint config; AGENTS.md lint step cannot run as written.
- No i18n; all English. No accessibility labels.
- `store.tsx` writes the full state on every keystroke-level change that reaches the store (e.g. toggles), not debounced.
- Version string is duplicated in `app.json`, `src/lib/version.ts`, `BUILD.md`, and `package.json` (which is stale).

### 8.6 Architectural decisions not to change casually

- **Single global store in `src/store.tsx` with a plain `AppState` JSON blob in AsyncStorage key `restuder.state.v4`.** Changing the shape without a migration/bump will break installed users' data. `mergeState` relies on spreads over defaults; keep that pattern for new fields.
- **Manual navigation state in `App.tsx`** (tabs + overlay booleans + `ring`/`editing`/`activeCheck`). Many screens and effects depend on `Shell` remounting or hiding tabs; moving to Expo Router is a big change, not a drop-in.
- **Alarm dispatch is a 1-second `now` tick in `Shell`** with `lastFired` dedupe. Do not replace it with a background scheduler without also redoing snooze/wake-check semantics.
- **One global audio player in `src/lib/sound.ts`** (alarm, ambient, preview, mute all share it). Any new audio must go through it or stop it first, otherwise sounds overlap or get cut.
- **Notification identity rules:** the timer notice MUST keep the fixed `TIMER_NOTICE_ID`; the timer-end notification MUST NOT get a fixed identifier (otherwise it replaces the notice). Keep `syncNotifications` cancelling then rebuilding from scratch.
- **Alarm burst** (10 notifications, 45 s apart, bundled WAV per channel) is the closed-app alarm. Changing the count/gap or channel mapping changes the real-device behaviour.
- **Pro and paywall checks are inline booleans**, not a service. Keep `settings.pro` as the single gate unless real billing is added.
- **Timer end reuses `Ringing`** with the fixed "Time's up" payload; `completeRing`/`snooze`/wake-check logic assumes `ring.kind` may be `"timer"`.
- **`MONKEY`-free screen contract:** screens take plain props; only `App.tsx` touches the store. Keep this so screens stay testable.
- **Theme via `ThemeContext`** (`useTheme()`); the game panels intentionally use the fixed `GAME_THEME`, not the app theme.
- **No native folders in git; config in `app.json` + config plugins.** Hand edits to generated `android/` would be lost on the next prebuild.
- **Expo SDK 58 APIs**: `expo-audio` (`createAudioPlayer`, `useAudioRecorder`, `setAudioModeAsync`) replaced the older `expo-av`; `Notifications.SchedulableTriggerInputTypes.DATE`; don't port old snippets from memory.

### 8.7 Previous failed or abandoned attempts worth knowing

- **A build was canceled on purpose in 1.7.0** (`88e6796e-…`) because it was made before two fixes: the timer notice and the timer-end notification shared an identifier problem, and copy-day grammar was wrong ("1 class goes" vs "classes go"). The buggy build was never distributed. The shipped 1.7.0 build is `0517ed82-…`.
- **Theme `daylight` was removed in 1.2.0** and mapped to `ivory` on load. Old screenshots or notes may mention Daylight.
- **The timer used to have seconds pickers**; removed in 1.3.0 ("No seconds anywhere"). Don't reintroduce seconds.
- **Older rounds**: 1.1.0 added sound/music groups and wheel pickers; 1.2.0 added focus methods, full-screen timer, timer looks, Classic free; 1.3.0 added 20 music tracks, Ivory theme, Terms, sign-in demo, onboarding; 1.4.0 added mission pop-up demos, 50 quotes, morning report, email/phone sign-in field, Pro table; 1.5.0 added per-step action "Use this mission", music moved into one card, look pass; 1.6.0 added timer-in-background notifications, closed-app alarm burst, notification tap → ring, Back block, Walk It / Scream It / Step & mic permissions, Help/About, Leaderboard, full-screen ring; 1.7.0 added the timer panel notice, music-follows-timer, timetable rewrite. Details are in `BUILD.md`.
- **Native blockers were requested repeatedly and were not implemented** (lock-screen full-screen alarm, Home block, uninstall guard, reels blocker). Each time they were declared out of scope because they need native Android code that cannot be verified without a device. The Help FAQ and BUILD.md state this.
- **Free file hosts** (0x0.st, bashupload) timed out from this environment; the 1.7.0 code was shared through a small published static page instead. Not relevant to the app itself.

### 8.8 Recommended next steps (in priority order)

1. **Put the project under git** in a repo the next developer controls; commit the current `restuder/` as the 1.7.0 baseline before any edit (everything is untracked right now).
2. **Verify 1.7.0 on a real Android phone**: closed-app timer notice in the panel, music start/stop on pause/resume/end, closed-app alarm burst, notification tap → missions, timetable reminders, Walk It/Scream It sensors, wake check, snooze, overnight repeat. Fix from those findings. The suspicion list in §8.5 (recorder effect, pedometer delta) should be checked first.
3. **Fix the cheap bugs** from §8.5: `musicOn` persistence (or derive it from settings), `snoozeMin === 0` clearing `snoozeLimit`, timer-end channel using the user's sound, Home "THIS WEEK" count, `package.json` version, validation of mission/sound ids in `mergeState`, stale comments and AGENTS.md router section.
4. **Add a minimal test setup** (e.g. `jest-expo` or plain unit tests for `time.ts`, `quotes.ts`, `timerMethods.ts`, `mergeState`) so pure logic no longer relies on manual browser checks.
5. **Real distribution**: bump `versionCode` for each build, produce a production AAB (`--profile production`), set up Play Billing for Pro, replace the placeholder support email, get a lawyer-reviewed Terms/Privacy text, and add a Play Store privacy policy.
6. **Only then native work** (new development build with config plugins or a custom native module): full-screen intent over lock screen, boot receiver, foreground service for the alarm, optionally usage-access blocker. These require a device to test and a new EAS dev-client workflow.
7. Backend (accounts sync, global leaderboard) only if the product needs it; it is currently fully offline by design.

---

## 9. Complete source handover

The accompanying archive `restuder-1.7.0-source.zip` contains the complete current project source needed to rebuild version 1.7.0:

- All TypeScript/TSX: `App.tsx`, `index.ts`, every file in `src/` (store, types, theme, components, games, lib, missions, screens).
- All assets: `assets/` (icons, splash, favicon, and all 50 WAV files in `assets/sounds`).
- Config and build: `app.json`, `eas.json`, `package.json`, `package-lock.json`, `tsconfig.json`, `.gitignore`, `LICENSE`, `index.ts`.
- Scripts: `scripts/make-sounds.mjs`, `scripts/make-music.mjs`.
- Docs: `AGENTS.md`, `BUILD.md`, `CHANGES-1.7.0.md`, `PROJECT_HANDOFF.md`.

Excluded on purpose: `node_modules/`, `dist/`, `.expo/`, APK/AAB files, build caches, any secrets (none are in the tree).

To reconstruct: unzip, `cd restuder`, `npm ci`, then use the commands in §7.5. `EXPO_TOKEN` must be supplied separately by the project owner for EAS builds.

---

## 10. Final status summary (the four categories)

### Implemented and verified (typecheck + web build + browser checks)
- Store, persistence, hydration, state merge.
- All screens render and navigate via tabs; overlays open and close.
- Alarm editor (time, repeat, missions with limits, difficulty, sound preview selection, wake check + quote picker, snooze, loud, ramp), save, delete confirm.
- In-app alarm firing logic, ring flow, snooze counter, wake-check overlay (type-to-match, 120 s expiry), complete→wake log.
- Mission games (all 17 render; logic win conditions in source), mission preview demos.
- Timer: setup (wheels/typing/presets/method/look/music toggle), start/pause/resume/stop, full-screen timer UI with 6 looks, focus/break phase switching in code, timer end → ring (math), focus log entry.
- Timetable rewrite: next class, day strip, NOW line, gaps, copy day, week board, stats, editor, colours; class reminder scheduling code path runs through the same sync.
- Insights report, local leaderboard calculations, streaks.
- Login demo with terms gate, test code 101, onboarding walkthrough, Sign out.
- Pro modal table and local unlock; Pro locks on missions/sounds/methods/looks.
- Settings, Help/About/Terms modals, theme switching (4 themes).
- Notification scheduling calls run without errors in the web build (no-op on web); timer notice/pause/off text logic checked in web build.
- Version 1.7.0, Android code 9, APK built and statically valid.

### Implemented but not verified on real hardware
- The timer panel notice remaining after the app is closed (and its pause variant).
- Closed-app alarm burst (10 notifications over ~7 minutes) and their sound/vibration/DND behaviour.
- Notification tap → full ring screen on a cold start.
- Background timer: end alert when closed; phase catch-up on reopen.
- Music start/stop exact timing on a real audio session (including "loud" do-not-mix mode).
- Timetable class reminders as notifications.
- Sensor missions (shake, walk, scream) with real permissions and hardware.
- Wake check and snooze timing on a real phone.
- Notification permission prompts and Android channel creation.

### Partially implemented / demo or mock
- Sign-in (local fake accounts, no auth).
- Pro (local boolean, no billing).
- Leaderboard (single device, no other users).
- Support/review (placeholder email + mailto only).
- Terms (draft text).
- Custom sounds (cache-only URI; bundled fallback for notifications).
- Week board / timetable (no link to alarms).
- Panel notice shows end time, not a live countdown.
- Home screen "THIS WEEK" count (label vs data).

### Planned but not implemented
- Full-screen alarm over the lock screen.
- Home-button block / kiosk mode.
- Uninstall guard (device admin).
- Real reels/social blocker.
- Cloud leaderboard and accounts sync.
- Boot receiver to reschedule after restart.
- Snooze / wake-up check while the app is closed.
- Play Store release (AAB, listing, privacy policy, real Terms, real support email) and iOS.
- Automated tests and lint setup.

---

*End of handoff. All file paths are relative to `/workspace/chats/b9bbe14a8fa5b1dbe128fb99/restuder`.*
