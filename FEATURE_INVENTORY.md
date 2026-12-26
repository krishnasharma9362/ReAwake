# Feature inventory

Status labels:

- **Working (code + build)** — code is present and compiled in this handover. Not run on a real Android device here.
- **Partially working** — implemented with a known limit, fallback or external setup.
- **Not working** — code exists but a required part is missing.
- **Not implemented** — no code for it.

No item below was tested on a physical device or emulator in this environment. That is a limit of the handover machine, not a claim that the feature fails.

## Alarms

| Feature | Main files | Status |
| --- | --- | --- |
| Create, edit, delete alarms | `src/screens/AlarmEditor.tsx`, `HomeScreen.tsx`, `src/store.tsx` | Working (code + build) |
| Enable / disable alarm | `HomeScreen.tsx`, `store.tsx` | Working (code + build) |
| Repeat days and one-time alarms | `AlarmEditor.tsx`, `src/lib/time.ts`, `AlarmCore.kt` | Working (code + build) |
| Next-occurrence scheduling | `src/lib/time.ts`, `AlarmCore.kt` | Working (code + build) |
| Snooze with limit and interval | `Ringing.tsx`, `App.tsx`, `AlarmService.kt` | Working (code + build) |
| Dismiss after missions | `Ringing.tsx`, `App.tsx`, `AlarmService.kt` | Working (code + build) |
| Wake-up Check (quote typing) | `WakeCheckOverlay.tsx`, `src/lib/quotes.ts`, `App.tsx` | Working (code + build), Pro-gated |
| 17 wake-up missions | `src/missions/catalog.ts`, `src/games/*` | Working (code + build) |
| Shake / walk / scream sensors | `src/games/bodyGames.tsx`, `expo-sensors` | Partially working — needs permissions and a real device |
| Full-screen ringing UI | `Ringing.tsx`, `plugins/withAlarmActivity.js` | Working (code + build) |
| Native alarm rings with app closed | `AlarmService.kt`, `AlarmReceiver` | Working (code + build) |
| Reboot / clock-change rescheduling | `BootReceiver`, `AlarmScheduler.rescheduleAll` | Working (code + build) |
| Exact alarm permission flow | `AlarmSetup.tsx`, `reliability.ts`, `ReWakeyAlarmModule.kt` | Partially working — Android may delay without exact access |
| Battery optimisation flow | `SettingsScreen.tsx`, `ReWakeyAlarmModule.kt` | Partially working — OEM screens differ |
| Alarm sound library | `src/lib/sounds.ts`, `assets/sounds`, native `res/raw` | Working (code + build) |
| Custom sound from phone | `src/lib/pickSound.ts`, `AlarmService.createFromUri` | Partially working — `file://` access can fail after cleanup |
| Loud mode / volume ramp | `AlarmService.kt`, `alarmEngine.ts` | Working (code + build) |
| Media-stream-only audio | `AlarmService.kt` | Working (code + build) |
| Optional system volume boost and restore | `AlarmService.kt` | Partially working — some phones block stream changes |
| Block volume-down/mute while ringing | `VolumeKeyGuard.kt`, `MainActivity.kt` | Partially working — foreground app only |

## Focus and Pomodoro

| Feature | Main files | Status |
| --- | --- | --- |
| Focus timer with timestamp persistence | `TimerScreen.tsx`, `FocusTimer.tsx`, `App.tsx`, `store.tsx` | Working (code + build) |
| Timer methods (Classic, Pomodoro, 52/17, Ultradian, Study, Deep) | `src/lib/timerMethods.ts`, `pomodoro.ts` | Working (code + build) |
| Manual break (5/10/15/20/custom) | `FocusTimer.tsx`, `App.tsx` | Working (code + build) |
| Save and resume exact focus time | `App.tsx` (`startBreak`, `skipBreak`) | Working (code + build) |
| Auto-start breaks and next focus | `App.tsx`, `TimerScreen.tsx` | Working (code + build) |
| Long break after N rounds | `src/lib/pomodoro.ts` | Working (code + build) |
| Phase chime / vibration | `App.tsx`, `notifications.ts` | Working (code + build) |
| Timer panel notification | `src/lib/notifications.ts` | Working (code + build) |
| Focus music under timer | `src/lib/sound.ts`, `MusicPanel.tsx` | Working (code + build) |
| Morning Launch (25 min) | `store.tsx`, `HomeScreen.tsx` | Working (code + build) |

## Sleep, school, insights

| Feature | Main files | Status |
| --- | --- | --- |
| Sleep sounds and sleep timer | `SleepScreen.tsx`, `App.tsx`, `sound.ts` | Working (code + build) |
| Breathing session count | `SleepScreen.tsx`, `store.tsx` | Working (code + build) |
| School timetable CRUD | `TimetableScreen.tsx`, `store.tsx` | Working (code + build) |
| Class reminders | `notifications.ts` | Working (code + build) |
| Next class and free gaps | `TimetableScreen.tsx` | Working (code + build) |
| Wake-up report / insights | `InsightsScreen.tsx` | Working (code + build) |
| Local leaderboard (7 days) | `Leaderboard.tsx` | Partially working — this phone only, no server |
| XP, daily quests, badges | `src/lib/gamification.ts`, `store.tsx` | Working (code + build) |
| Streak calculation | `src/lib/time.ts`, `HomeScreen.tsx` | Working (code + build) |
| Themes (Midnight, Ember, Aurora, Ivory) | `src/theme.ts` | Working (code + build); Ember/Aurora are Pro |
| Timer looks (6) | `src/lib/timerThemes.ts` | Working (code + build); most are Pro |

## Account, onboarding, settings

| Feature | Main files | Status |
| --- | --- | --- |
| Onboarding walkthrough | `Onboarding.tsx` | Working (code + build) |
| Local sign-in (Google demo, email/phone, test code) | `LoginScreen.tsx` | Partially working — no auth server; demo only |
| Terms acceptance | `LoginScreen.tsx`, `TermsScreen.tsx`, `store.tsx` | Working (code + build) |
| First-run permission setup | `AlarmSetup.tsx` | Working (code + build) |
| Settings and diagnostics | `SettingsScreen.tsx`, `SettingsExtra.tsx`, `reliability.ts` | Working (code + build) |
| Custom sounds management | `SettingsScreen.tsx`, `pickSound.ts` | Working (code + build) |
| Help / About pages | `HelpScreen.tsx`, `AboutScreen.tsx` | Working (code + build) |
| Local data persistence and migration | `store.tsx` | Working (code + build) |
| Reset all data | `SettingsScreen.tsx`, `store.tsx` | Working (code + build) |
| Notifications and channels | `notifications.ts` | Working (code + build) |

## Pro and billing

| Feature | Main files | Status |
| --- | --- | --- |
| Central entitlement (free/test/promo/purchase) | `src/lib/entitlements.ts` | Working (code + build) |
| Test unlock (TEST label) | `ProModal.tsx`, `testChannels.ts` | Working in test channel only |
| Test redeem code `1` | `entitlements.ts` | Working in test channel only |
| Promo backend provider | `entitlements.ts` | Partially working — needs `PROMO_API_URL` |
| Plan selection and review | `ProModal.tsx`, `billing.ts` | Working (code + build) |
| Google Play checkout | `billing.ts` | Not working — provider reports "unconfigured", no library |
| Purchase restore | `billing.ts`, `ProModal.tsx` | Not working — no store connection |
| Pro gates (Wake-up Check, themes, timer looks, sounds) | `premium.ts`, screens | Working (code + build) |

## Platform

| Feature | Main files | Status |
| --- | --- | --- |
| Android native build | `android/`, `modules/restuder-alarm` | Working (release APK built after the rebrand for 3 ABIs; signed with debug key, R8 minify off for that build) |
| iOS support | `app.json` has a bundle id | Not implemented — no iOS native project or testing |
| Web preview | Expo web export | Working for UI only; native alarm engine absent |
| Automated unit tests | none | Not implemented |
| Lint configuration | none | Not implemented |
| Localisation | English strings in code | Not implemented |
