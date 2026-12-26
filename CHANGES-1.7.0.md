# Restuder Alarm · Version 1.7.0

> **Historical document.** This file was written when the app was called Restuder Alarm. ReDevelops renamed it to ReAwake at version 2.3.0. The text below is kept unchanged as a record.

This is the final update. This file has two parts:

1. What I did in this update.
2. The full code of every file I changed.

Version: **1.7.0**, Android versionCode **9**.

---

## 1. What I did

### Your four requests

| Request | What I did |
| --- | --- |
| The running timer must show in the notification panel when the app is closed | I added a notice with a fixed ID. The phone keeps it in the panel after you close the app. It shows the end time when the timer runs. It shows the time left when the timer is paused. It goes away when the timer is off. |
| Timer music must play only while the timer runs | Music now follows the timer. Music starts when the timer starts or resumes. Music stops on pause and on stop. The setup screen only picks the track. |
| The timetable center looks boring | I rewrote the timetable screen. It now has a Next class card, a day strip, a NOW line, free-gap hints, Copy day, a week board, small stats and an empty-state fast start. |
| Improve anything else (final update) | Texts are clearer. Music messages match the new behaviour. The version number is 1.7.0. |

### Steps, in order

1. Read the timer, notification and music code.
2. Added the panel notice in `src/lib/notifications.ts`:
   - new channel `timer` (low importance, no sound, no vibration)
   - fixed ID `restuder-timer-running`
   - `showTimerNotice`, `dismissTimerNotice`, `syncTimerNotice`
   - the timer-end notice now uses no fixed ID, so it cannot replace the notice
3. Changed `App.tsx`:
   - `musicOn` replaces `musicPlaying` and holds your choice only
   - a ref `ambientSong` starts and stops the sound to match the timer
   - music starts only when the timer runs and the app is not ringing
   - `syncNotifications` gets the timer state, and the sync signature includes the timer
4. Changed `src/screens/TimerScreen.tsx` and `src/screens/FocusTimer.tsx`:
   - the music button says "Music on with timer" or "Music off with timer"
   - the note says music plays only while the timer runs
   - the timer footer says the timer stays in the notification panel
5. Rewrote `src/screens/TimetableScreen.tsx` with the new layout.
6. Bumped `src/lib/version.ts` and `app.json` to 1.7.0 / code 9. Added a "What changed in 1.7.0" part to `BUILD.md`.
7. Ran the checks: `npx tsc --noEmit` passed with 0 errors. `npx expo export --platform web` passed.
8. Tested the web build in the cloud browser:
   - added a class, saw the Next class card, the NOW line and the save message
   - Copy day copied 1 class to Friday
   - the music button changed to "Music on with timer"
   - start, pause, resume and end worked on the full-screen timer
   - Settings showed v1.7.0
9. Built the APK with EAS. Build ID `0517ed82-ba0f-4061-bc3f-5e794bc8f09f`.
10. Checked the APK: zip is valid, the signature block is there, the package is `com.restuder.alarm` 1.7.0 code 9, minSdk 24. The bundle has the new texts.
11. Saved the APK as `restuder-build/restuder-alarm-1.7.0.apk` (81,525,484 bytes).

APK link: https://expo.dev/artifacts/eas/_KYYkbGbFyaJ5n-OIr7zNLB2Eb3iL4P66ioAkp0X8Cs.apk

### What I could not check

- The panel notice on a real Android phone. There is no phone in my machine.
- Real music sound, and music stop on pause.
- Step and microphone missions on hardware.
- The alarm sound when the app is closed.

### Limits that stay

- No full-screen alarm over the lock screen. This needs native code.
- No Home-button block and no uninstall guard.
- No real blocker for reels.
- No server for the leaderboard.
- The panel notice shows the end time, not a live countdown.

---

## 2. The code

Each part below is the full file after the update.

### `restuder/App.tsx`

```tsx
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AlarmEditor } from "./src/screens/AlarmEditor";
import { FocusTimer } from "./src/screens/FocusTimer";
import { HomeScreen } from "./src/screens/HomeScreen";
import { InsightsScreen } from "./src/screens/InsightsScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { Onboarding } from "./src/screens/Onboarding";
import { ProModal } from "./src/screens/ProModal";
import { Ringing } from "./src/screens/Ringing";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { TimerScreen } from "./src/screens/TimerScreen";
import { TimetableScreen } from "./src/screens/TimetableScreen";
import { WakeCheckOverlay } from "./src/screens/WakeCheckOverlay";
import { StoreProvider, newAlarm, useStore } from "./src/store";
import { ThemeContext, THEMES } from "./src/theme";
import { confirmAction } from "./src/lib/feedback";
import {
  sendTestNotification,
  setupNotifications,
  syncNotifications,
} from "./src/lib/notifications";
import { setCustomSoundList } from "./src/lib/sounds";
import { startAmbient, stopSound } from "./src/lib/sound";
import { timerMethod } from "./src/lib/timerMethods";
import { alarmTime, fireKey, id } from "./src/lib/time";
import type {
  Alarm,
  RingPayload,
  SoundId,
  TimerMethodId,
  TimerState,
  TimerThemeId,
} from "./src/types";

setupNotifications();

const EMPTY_TIMER: TimerState = {
  total: 0,
  endsAt: null,
  pausedLeft: null,
  method: "classic",
  phase: "focus",
  round: 1,
  theme: "ink",
};

type Tab = "alarms" | "timer" | "school" | "insights" | "settings";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "alarms", label: "Alarms", icon: "⏰" },
  { id: "timer", label: "Timer", icon: "⏳" },
  { id: "school", label: "School", icon: "🎓" },
  { id: "insights", label: "Report", icon: "🌅" },
  { id: "settings", label: "Settings", icon: "⚙️" },
];

function Shell() {
  const {
    state,
    ready,
    setAlarms,
    setSettings,
    setTimer,
    setSnoozes,
    setChecks,
    saveAlarm,
    deleteAlarm,
    toggleAlarm,
    saveClass,
    deleteClass,
    toggleClass,
    setTheme,
    addCustomSound,
    removeCustomSound,
    addWakeLog,
    addFocus,
    setAccount,
    setAcceptedTerms,
    finishOnboarding,
  } = useStore();

  const insets = useSafeAreaInsets();

  const theme = useMemo(
    () => THEMES.find((item) => item.id === state.settings.theme) ?? THEMES[0],
    [state.settings.theme],
  );

  const [now, setNow] = useState(() => new Date());
  const [tab, setTab] = useState<Tab>("alarms");
  const [ring, setRing] = useState<RingPayload | null>(null);
  const [snoozeUsed, setSnoozeUsed] = useState(0);
  const [editing, setEditing] = useState<Alarm | null>(null);
  const [proOpen, setProOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** The user wants calm music under the timer. Audio only runs with the timer. */
  const [musicOn, setMusicOn] = useState(false);
  /** Bumped after an alarm or snooze, so the phone reminders are rebuilt. */
  const [syncTick, setSyncTick] = useState(0);

  const activeCheck = state.checks.find((check) => check.at <= now.getTime()) ?? null;
  const checkId = activeCheck?.id;
  const timerActive = state.timer.endsAt !== null || state.timer.pausedLeft !== null;
  const timerPaused = state.timer.endsAt === null && state.timer.pausedLeft !== null;

  // Phone sounds live in a module list, so the sound helpers can play them.
  useEffect(() => {
    setCustomSoundList(state.settings.customSounds);
  }, [state.settings.customSounds]);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Fire a matching alarm once per minute.
  useEffect(() => {
    if (!ready || ring || activeCheck) return;
    const key = fireKey(now, alarmTime({ hour: now.getHours(), minute: now.getMinutes() } as Alarm));
    const due = state.alarms.find(
      (alarm) =>
        alarm.enabled &&
        alarm.hour === now.getHours() &&
        alarm.minute === now.getMinutes() &&
        alarm.lastFired !== key &&
        (alarm.days.length === 0 || alarm.days.includes(now.getDay())),
    );
    if (!due) return;

    setAlarms((list) =>
      list.map((alarm) => (alarm.id === due.id ? { ...alarm, lastFired: key } : alarm)),
    );
    setSnoozeUsed(0);
    setRing(toRing(due));
  }, [now, ready, ring, activeCheck, state.alarms, setAlarms]);

  // Move the timer through its focus and break blocks, then ring.
  useEffect(() => {
    if (ring || activeCheck) return;
    const timer = state.timer;
    if (timer.endsAt === null || now.getTime() < timer.endsAt) return;
    const method = timerMethod(timer.method);
    const multiRound = method.rest > 0 && method.rounds > 1;
    if (timer.phase === "focus") addFocus(timer.total / 60_000);
    if (multiRound && timer.phase === "focus" && timer.round < method.rounds) {
      setTimer({
        ...timer,
        phase: "rest",
        total: method.rest * 60_000,
        endsAt: Date.now() + method.rest * 60_000,
        pausedLeft: null,
      });
      return;
    }
    if (multiRound && timer.phase === "rest") {
      setTimer({
        ...timer,
        phase: "focus",
        total: method.focus * 60_000,
        endsAt: Date.now() + method.focus * 60_000,
        round: timer.round + 1,
        pausedLeft: null,
      });
      return;
    }
    setTimer({ ...EMPTY_TIMER, theme: timer.theme });
    setSnoozeUsed(0);
    setRing({
      id: id(),
      kind: "timer",
      title: "Time's up",
      label: "Your timer finished",
      sound: "beeps",
      missions: ["math"],
      difficulty: 2,
      snoozeMin: 0,
      snoozeLimit: 0,
      ramp: false,
      loud: true,
      wakeCheck: false,
      checkDelay: 3,
    });
  }, [now, ring, activeCheck, state.timer, setTimer, addFocus]);

  // Bring back a snoozed alarm.
  useEffect(() => {
    if (ring || activeCheck) return;
    const due = state.snoozes.find((entry) => entry.at <= now.getTime());
    if (!due) return;
    setSnoozes((list) => list.filter((entry) => entry.id !== due.id));
    setSnoozeUsed(due.used);
    setRing({ ...due.ring, id: id() });
  }, [now, ring, activeCheck, state.snoozes, setSnoozes]);

  // Keep the phone reminders in step with the alarms, the timetable and the timer.
  const signature = `${state.alarms
    .map((alarm) => `${alarm.id}-${alarm.enabled}-${alarm.hour}-${alarm.minute}-${alarm.sound}-${alarm.days.join(".")}`)
    .join("|")}::${state.timetable
    .map((entry) => `${entry.id}-${entry.enabled}-${entry.day}-${entry.hour}-${entry.minute}-${entry.remindBefore}-${entry.subject}`)
    .join("|")}::timer-${state.timer.endsAt ?? "off"}-${state.timer.pausedLeft ?? "run"}-${state.timer.phase}-${syncTick}`;
  const lastSignature = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    if (lastSignature.current === signature) return;
    lastSignature.current = signature;
    syncNotifications(state.alarms, state.timetable, state.timer);
  }, [ready, signature, state.alarms, state.timetable, state.timer]);

  const musicId = state.settings.focusMusic;

  // Music follows the timer: it plays on start and resume, and stops on pause,
  // on end and while an alarm rings. A ref keeps the audio call in step.
  const ambientSong = useRef<SoundId | null>(null);
  useEffect(() => {
    if (ring) {
      // The ringing screen owns the sound from here.
      ambientSong.current = null;
      return;
    }
    const play = musicOn && state.timer.endsAt !== null && !timerPaused;
    if (play) {
      if (ambientSong.current !== musicId) {
        ambientSong.current = musicId;
        void startAmbient(musicId);
      }
      return;
    }
    if (ambientSong.current !== null) {
      ambientSong.current = null;
      stopSound();
    }
  }, [musicOn, timerPaused, ring, musicId, state.timer.endsAt]);

  const toggleMusic = () => setMusicOn((value) => !value);

  const pickMusic = (next: SoundId) => setSettings({ focusMusic: next });

  const completeRing = () => {
    if (!ring) return;
    stopSound();
    addWakeLog(ring.missions);
    if (ring.alarmId && ring.once) {
      setAlarms((list) =>
        list.map((alarm) => (alarm.id === ring.alarmId ? { ...alarm, enabled: false } : alarm)),
      );
    }
    if (ring.kind === "alarm" && ring.wakeCheck) {
      setChecks((list) => [
        ...list,
        { id: id(), at: Date.now() + ring.checkDelay * 60_000, ring: { ...ring, id: id() } },
      ]);
    }
    setSnoozeUsed(0);
    setRing(null);
    setSyncTick((value) => value + 1);
  };

  const snooze = () => {
    if (!ring) return;
    const used = snoozeUsed + 1;
    setSnoozes((list) => [
      ...list,
      { id: id(), at: Date.now() + ring.snoozeMin * 60_000, ring, used },
    ]);
    setSnoozeUsed(0);
    setRing(null);
    stopSound();
    setSyncTick((value) => value + 1);
  };

  // Back is blocked while an alarm rings. The user must finish the missions.
  useEffect(() => {
    if (!ring) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [ring]);

  // Tapping an alarm notification opens the full ring screen, even from a
  // closed app. This is how a closed app still rings with a mission.
  const answered = useRef<string | null>(null);
  useEffect(() => {
    if (!ready) return;
    const open = (response: Notifications.NotificationResponse) => {
      const key = response.notification.request.identifier;
      if (answered.current === key) return;
      answered.current = key;
      const data = response.notification.request.content.data as { alarmId?: string } | null;
      const alarm = state.alarms.find((item) => item.id === data?.alarmId);
      if (!alarm) return;
      setSnoozeUsed(0);
      setRing(toRing(alarm));
    };
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) open(response);
      })
      .catch(() => undefined);
    return () => sub.remove();
  }, [ready, state.alarms]);

  const simulateRing = () => {
    setSnoozeUsed(0);
    setRing({
      id: id(),
      kind: "alarm",
      title: "Ring test",
      label: "Sound check",
      sound: "siren",
      missions: ["math"],
      difficulty: 1,
      snoozeMin: 5,
      snoozeLimit: 1,
      ramp: false,
      loud: true,
      wakeCheck: false,
      checkDelay: 3,
    });
  };

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.bg }}>
        <ActivityIndicator color={theme.colors.accent} />
        <Text style={{ color: theme.colors.muted, marginTop: 12, fontSize: 13 }}>
          Waking up Restuder…
        </Text>
      </View>
    );
  }

  if (!state.account) {
    return (
      <ThemeContext.Provider value={theme}>
        <StatusBar style={theme.colors.isDark ? "light" : "dark"} />
        <LoginScreen
          acceptedTerms={state.acceptedTerms}
          onAcceptTerms={setAcceptedTerms}
          onSignedIn={(account) => {
            setAccount(account);
            setAcceptedTerms(true);
          }}
        />
      </ThemeContext.Provider>
    );
  }

  if (!state.onboarded) {
    return (
      <ThemeContext.Provider value={theme}>
        <StatusBar style={theme.colors.isDark ? "light" : "dark"} />
        <Onboarding
          pro={state.settings.pro}
          onUpgrade={() => setProOpen(true)}
          onSkip={finishOnboarding}
          onDone={(alarm) => {
            saveAlarm(alarm);
            finishOnboarding();
            setEditing(null);
            setTab("alarms");
          }}
        />
        <ProModal
          visible={proOpen}
          pro={state.settings.pro}
          onClose={() => setProOpen(false)}
          onUnlock={() => setSettings({ pro: true })}
        />
      </ThemeContext.Provider>
    );
  }

  return (
    <ThemeContext.Provider value={theme}>
      <StatusBar style={theme.colors.isDark ? "light" : "dark"} />
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bg }} edges={["top", "left", "right"]}>
        <LinearGradient
          colors={[theme.colors.bgAlt, theme.colors.bg]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View style={{ flex: 1 }}>
          {timerActive ? (
            <FocusTimer
              remaining={timerRemaining(state.timer)}
              total={state.timer.total}
              phase={state.timer.phase}
              methodId={state.timer.method}
              round={state.timer.round}
              paused={state.timer.endsAt === null}
              themeId={state.timer.theme}
              pro={state.settings.pro}
              musicId={musicId}
              musicPlaying={musicOn && !timerPaused}
              onMusic={pickMusic}
              onToggleMusic={toggleMusic}
              onPause={() =>
                setTimer((current) => ({
                  ...current,
                  pausedLeft: Math.max(0, (current.endsAt ?? Date.now()) - Date.now()),
                  endsAt: null,
                }))
              }
              onResume={() =>
                setTimer((current) => ({
                  ...current,
                  endsAt: Date.now() + (current.pausedLeft ?? 0),
                  pausedLeft: null,
                }))
              }
              onStop={() => setTimer({ ...EMPTY_TIMER, theme: state.timer.theme })}
              onTheme={(themeId: TimerThemeId) =>
                setTimer((current) => ({ ...current, theme: themeId }))
              }
              onUpgrade={() => setProOpen(true)}
            />
          ) : tab === "alarms" ? (
            <HomeScreen
              now={now}
              alarms={state.alarms}
              log={state.log}
              pro={state.settings.pro}
              onNew={() => setEditing(newAlarm())}
              onOpenTimer={() => setTab("timer")}
              onEdit={(alarm) => setEditing(alarm)}
              onToggle={(alarm) => toggleAlarm(alarm.id)}
              onUpgrade={() => setProOpen(true)}
              onOpenInsights={() => setTab("insights")}
              accountName={state.account.name}
            />
          ) : tab === "timer" ? (
            <TimerScreen
              timer={state.timer}
              pro={state.settings.pro}
              onStart={(seconds: number, method: TimerMethodId) => {
                if (seconds <= 0) return;
                setTimer({
                  total: seconds * 1000,
                  endsAt: Date.now() + seconds * 1000,
                  pausedLeft: null,
                  method,
                  phase: "focus",
                  round: 1,
                  theme: state.timer.theme,
                });
              }}
              onTheme={(themeId: TimerThemeId) =>
                setTimer((current) => ({ ...current, theme: themeId }))
              }
              onUpgrade={() => setProOpen(true)}
              musicId={musicId}
              musicOn={musicOn}
              onMusic={pickMusic}
              onToggleMusic={toggleMusic}
            />
          ) : tab === "school" ? (
            <TimetableScreen
              entries={state.timetable}
              onSave={saveClass}
              onDelete={deleteClass}
              onToggle={toggleClass}
            />
          ) : tab === "insights" ? (
            <InsightsScreen log={state.log} alarms={state.alarms} focusLog={state.focusLog} />
          ) : (
            <SettingsScreen
              settings={state.settings}
              account={state.account}
              onTheme={setTheme}
              onTimerTheme={(timerTheme) => setSettings({ timerTheme })}
              onHaptics={(haptics) => setSettings({ haptics })}
              onUpgrade={() => setProOpen(true)}
              onSignOut={() => setAccount(null)}
              onTestRing={simulateRing}
              onRemoveCustomSound={removeCustomSound}
              notice={notice}
              onTestNotification={async () => {
                const sent = await sendTestNotification(10);
                setNotice(
                  sent
                    ? "Test reminder sent. It arrives in 10 seconds."
                    : "Allow notifications for Restuder Alarm in phone settings, then try again.",
                );
              }}
            />
          )}
        </View>

        {timerActive ? null : (
        <View
          style={{
            flexDirection: "row",
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            backgroundColor: theme.colors.bg,
            paddingTop: 7,
            paddingBottom: Math.max(insets.bottom, 10) + 4,
            paddingHorizontal: 6,
          }}
        >
          {TABS.map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 4 }}
              >
                <View
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 3,
                    borderRadius: 999,
                    backgroundColor: active ? theme.colors.accentSoft : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 16, opacity: active ? 1 : 0.45 }}>{item.icon}</Text>
                </View>
                <Text
                  style={{
                    color: active ? theme.colors.accent : theme.colors.muted,
                    fontSize: 10,
                    fontWeight: active ? "800" : "700",
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        )}
      </SafeAreaView>

      {editing ? (
        <AlarmEditor
          initial={editing}
          pro={state.settings.pro}
          onClose={() => setEditing(null)}
          onSave={(alarm) => {
            saveAlarm(alarm);
            setEditing(null);
          }}
          onDelete={(alarmId) => {
            const alarm = state.alarms.find((item) => item.id === alarmId);
            if (!alarm) return;
            confirmAction(
              "Delete alarm?",
              `${alarmTime(alarm)} · ${alarm.label || "Alarm"}`,
              "Delete",
              () => {
                deleteAlarm(alarmId);
                setEditing(null);
              },
            );
          }}
          onUpgrade={() => setProOpen(true)}
          onAddCustomSound={(sound) => {
            addCustomSound(sound);
          }}
          onRemoveCustomSound={removeCustomSound}
        />
      ) : null}

      <ProModal
        visible={proOpen}
        pro={state.settings.pro}
        onClose={() => setProOpen(false)}
        onUnlock={() => setSettings({ pro: true })}
      />

      {activeCheck ? (
        <WakeCheckOverlay
          key={checkId}
          check={activeCheck}
          onAwake={() => setChecks((list) => list.filter((check) => check.id !== checkId))}
          onExpired={() => {
            setChecks((list) => list.filter((check) => check.id !== checkId));
            setSnoozeUsed(0);
            setRing({ ...activeCheck.ring, id: id() });
          }}
        />
      ) : null}

      {ring ? (
        <Ringing
          ring={ring}
          snoozeUsed={snoozeUsed}
          haptics={state.settings.haptics}
          onComplete={completeRing}
          onSnooze={snooze}
        />
      ) : null}
    </ThemeContext.Provider>
  );
}

function toRing(alarm: Alarm): RingPayload {
  return {
    id: id(),
    kind: "alarm",
    title: alarmTime(alarm),
    label: alarm.label || "Alarm",
    sound: alarm.sound,
    missions: alarm.missions,
    difficulty: alarm.difficulty,
    snoozeMin: alarm.snoozeMin,
    snoozeLimit: alarm.snoozeLimit,
    ramp: alarm.ramp,
    loud: alarm.loud,
    wakeCheck: alarm.wakeCheck,
    checkDelay: alarm.checkDelay,
    wakeQuote: alarm.wakeQuote,
    alarmId: alarm.id,
    once: alarm.days.length === 0,
  };
}

function timerRemaining(timer: TimerState): number {
  return timer.endsAt !== null
    ? Math.max(0, timer.endsAt - Date.now())
    : (timer.pausedLeft ?? 0);
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
```

### `restuder/src/lib/notifications.ts`

```tsx
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { Alarm, ClassEntry, TimerState } from "../types";
import { alarmTime, nextOccurrence, pad } from "./time";
import { notifySoundFile } from "./sounds";

const enabled = Platform.OS !== "web";

/**
 * An alarm must keep ringing when the app is closed. Android plays one
 * notification sound per notification, so the alarm schedules a short burst of
 * them. Together they ring for about seven minutes after the alarm time.
 */
const BURST_COUNT = 10;
const BURST_GAP_S = 45;

/** Android channel per bundled file. Only these four can play when closed. */
function channelFor(sound: string): string {
  return `alarm-${notifySoundFile(sound).replace(".wav", "")}`;
}

const CHANNEL_NAMES = ["siren", "beeps", "chime", "dawn"];

/**
 * One fixed identifier for the "timer is running" notice. A new notice with
 * the same identifier replaces the old one, so the panel never fills up.
 */
export const TIMER_NOTICE_ID = "restuder-timer-running";

export function setupNotifications(): void {
  if (!enabled) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!enabled) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

async function prepareChannels(): Promise<void> {
  if (Platform.OS !== "android") return;
  // Quiet channel for the running timer, so it never sounds like an alarm.
  await Notifications.setNotificationChannelAsync("timer", {
    name: "Focus timer",
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
    enableVibrate: false,
    showBadge: false,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  for (const name of CHANNEL_NAMES) {
    await Notifications.setNotificationChannelAsync(`alarm-${name}`, {
      name: `Alarm · ${name}`,
      importance: Notifications.AndroidImportance.MAX,
      sound: `${name}.wav`,
      vibrationPattern: [0, 500, 250, 500],
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
}

/** Android fields that make a notification behave like an alarm. */
function alarmContent() {
  return {
    priority: Notifications.AndroidNotificationPriority.MAX as string,
    // Sticky keeps the alarm in the shade until the missions are done.
    sticky: true,
    autoDismiss: false,
    color: "#E3B368",
  };
}

function nextClassReminder(entry: ClassEntry, from: Date): Date | null {
  if (!entry.enabled) return null;
  for (let offset = 0; offset <= 7; offset += 1) {
    const start = new Date(from);
    start.setDate(from.getDate() + offset);
    start.setHours(entry.hour, entry.minute, 0, 0);
    if (start.getDay() !== entry.day) continue;
    const at = new Date(start.getTime() - entry.remindBefore * 60_000);
    if (at.getTime() > from.getTime()) return at;
  }
  return null;
}

/** The repeat burst that lets a closed app ring like an alarm. */
async function scheduleAlarmBurst(alarm: Alarm, at: Date): Promise<void> {
  const base = at.getTime();
  const file = notifySoundFile(alarm.sound);
  const channelId = channelFor(alarm.sound);
  for (let index = 0; index < BURST_COUNT; index += 1) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `${alarmTime(alarm)} · ${alarm.label || "Restuder Alarm"}`,
        body:
          index === 0
            ? "Time to get up. Tap to open Restuder Alarm and finish your missions."
            : "Still ringing. Finish your mission to stop it.",
        sound: file,
        data: { alarmId: alarm.id },
        ...alarmContent(),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(base + index * BURST_GAP_S * 1000),
        channelId,
      },
    });
  }
}

function clockAt(ms: number): string {
  const at = new Date(ms);
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** Remove the running-timer notice from the panel. */
export async function dismissTimerNotice(): Promise<void> {
  if (!enabled) return;
  try {
    await Notifications.dismissNotificationAsync(TIMER_NOTICE_ID);
  } catch {
    // Nothing to remove.
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(TIMER_NOTICE_ID);
  } catch {
    // Nothing to cancel.
  }
}

/**
 * Shows the timer in the phone notification panel while it runs, so it stays
 * visible after the app is closed. Low importance, no sound, and sticky.
 */
async function showTimerNotice(title: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: TIMER_NOTICE_ID,
    content: {
      title,
      body,
      sound: false,
      priority: Notifications.AndroidNotificationPriority.LOW as string,
      sticky: true,
      autoDismiss: false,
      color: "#E3B368",
      data: { timerNotice: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      // A moment later, so it lands after this sync finishes.
      date: new Date(Date.now() + 700),
      channelId: "timer",
    },
  });
}

/** Keep the panel notice in step with the timer: running, paused or off. */
async function syncTimerNotice(timer: TimerState): Promise<void> {
  await dismissTimerNotice();
  if (timer.endsAt !== null) {
    const phase = timer.phase === "rest" ? "Break" : "Focus";
    await showTimerNotice(
      `${phase} timer · ends ${clockAt(timer.endsAt)}`,
      "Restuder Alarm keeps the timer running when the app is closed.",
    );
    return;
  }
  if (timer.pausedLeft !== null) {
    const left = Math.max(0, Math.ceil(timer.pausedLeft / 1000));
    await showTimerNotice(
      `Timer paused · ${Math.floor(left / 60)}:${pad(left % 60)} left`,
      "Tap to open Restuder Alarm and resume.",
    );
  }
}

async function scheduleTimerEnd(endsAt: number): Promise<void> {
  if (endsAt <= Date.now()) return;
  // A new identifier on purpose: a matching one would replace the notice that
  // is already in the panel before it shows up.
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Timer finished · Restuder Alarm",
      body: "Your focus block is done. Tap to close it and see your day.",
      sound: "beeps.wav",
      data: { timerEnd: true },
      ...alarmContent(),
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(endsAt),
      channelId: "alarm-beeps",
    },
  });
}

/**
 * Keeps the phone reminders in step with the alarms, the timetable and the
 * focus timer. It runs on every change, so old reminders never pile up.
 */
export async function syncNotifications(
  alarms: Alarm[],
  classes: ClassEntry[],
  timer: TimerState,
): Promise<void> {
  if (!enabled) return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const granted = await requestNotificationPermission();
    if (!granted) return;
    await prepareChannels();

    const now = new Date();
    const upcoming: { alarm: Alarm; at: Date }[] = [];
    for (const alarm of alarms) {
      if (!alarm.enabled) continue;
      const at = nextOccurrence(alarm, now);
      if (at) upcoming.push({ alarm, at });
    }

    for (const { alarm, at } of upcoming.slice(0, 6)) {
      await scheduleAlarmBurst(alarm, at);
    }

    for (const entry of classes.slice(0, 40)) {
      const at = nextClassReminder(entry, now);
      if (!at) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${entry.subject || "Class"} at ${alarmTime({ hour: entry.hour, minute: entry.minute } as Alarm)}`,
          body: entry.remindBefore > 0
            ? `Starts in ${entry.remindBefore} min${entry.room ? ` · Room ${entry.room}` : ""}`
            : `Class starts now${entry.room ? ` · Room ${entry.room}` : ""}`,
          sound: notifySoundFile("chime"),
          priority: Notifications.AndroidNotificationPriority.HIGH as string,
          data: { classId: entry.id },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: at,
          channelId: "alarm-chime",
        },
      });
    }

    await syncTimerNotice(timer);
    if (timer.endsAt !== null) {
      await scheduleTimerEnd(timer.endsAt);
    }
  } catch {
    // Notifications are optional. The in-app alarm still runs.
  }
}

/** Fires one reminder after a short delay so a closed app can be checked. */
export async function sendTestNotification(delaySeconds: number): Promise<boolean> {
  if (!enabled) return false;
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return false;
    await prepareChannels();
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Restuder Alarm · test",
        body: "Background reminder works. Tap to open the app.",
        sound: "siren.wav",
        data: { test: true },
        ...alarmContent(),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        repeats: false,
        channelId: "alarm-siren",
      },
    });
    return true;
  } catch {
    return false;
  }
}
```

### `restuder/src/screens/TimerScreen.tsx`

```tsx
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Button, Card, Chip, FadeIn, Label, ScreenHeader } from "../components/ui";
import { WheelColumn } from "../components/Wheel";
import { TIMER_METHODS, timerMethod } from "../lib/timerMethods";
import { TIMER_THEMES, timerTheme } from "../lib/timerThemes";
import { soundsByCategory, soundLocked, soundName, type SoundCategory } from "../lib/sounds";
import { pad } from "../lib/time";
import { useTheme, type Theme } from "../theme";
import type { SoundId, TimerMethodId, TimerState, TimerThemeId } from "../types";

const PRESETS = [5, 10, 15, 25, 45, 60];
/** Calm tracks sit under the timer, in the same card as the looks. */
const MUSIC_CATEGORIES: SoundCategory[] = ["Lo-fi", "Soft", "Nature", "Study"];

/** The length as HH:MM. The timer has no seconds to pick any more. */
function lengthLabel(hours: number, minutes: number): string {
  if (hours > 0) return `${hours}:${pad(minutes)}`;
  return `${pad(minutes)}:00`;
}

export function TimerScreen({
  timer,
  pro,
  onStart,
  onTheme,
  onUpgrade,
  musicId,
  musicOn,
  onMusic,
  onToggleMusic,
}: {
  timer: TimerState;
  pro: boolean;
  onStart: (seconds: number, method: TimerMethodId) => void;
  onTheme: (theme: TimerThemeId) => void;
  onUpgrade: () => void;
  musicId: SoundId;
  musicOn: boolean;
  onMusic: (id: SoundId) => void;
  onToggleMusic: () => void;
}) {
  const theme = useTheme();
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const [typing, setTyping] = useState(false);
  const [hourText, setHourText] = useState("00");
  const [minuteText, setMinuteText] = useState("25");
  const [methodId, setMethodId] = useState<TimerMethodId>("classic");
  const [methodsOpen, setMethodsOpen] = useState(false);
  const [styleTab, setStyleTab] = useState<"look" | "music">("look");
  const [musicCategory, setMusicCategory] = useState<SoundCategory>("Lo-fi");

  const method = timerMethod(methodId);
  const activeTheme = timerTheme(timer.theme);
  const total = hours * 3600 + minutes * 60;

  const pickMethod = (id: TimerMethodId) => {
    const next = timerMethod(id);
    if (next.pro && !pro) {
      onUpgrade();
      return;
    }
    setMethodId(id);
    if (next.focus > 0) {
      const h = Math.floor(next.focus / 60);
      const m = next.focus % 60;
      setHours(h);
      setMinutes(m);
      setHourText(pad(h));
      setMinuteText(pad(m));
    }
  };

  const setPreset = (value: number) => {
    setHours(0);
    setMinutes(value);
    setHourText("00");
    setMinuteText(pad(value));
  };

  const commit = (text: string, max: number, apply: (value: number) => void) => {
    const clean = text.replace(/[^0-9]/g, "").slice(0, 3);
    const value = Number(clean);
    if (clean.length === 0 || value > max) return;
    apply(value);
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 12 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <FadeIn>
        <ScreenHeader title="Timer" subtitle="Focus blocks that end with a mission." />
      </FadeIn>

      <FadeIn delay={40}>
        <Card style={{ gap: 12 }}>
          <Pressable onPress={() => setTyping((value) => !value)} style={{ alignItems: "center" }}>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: 58,
                fontWeight: "800",
                letterSpacing: -2.5,
                fontVariant: ["tabular-nums"],
              }}
            >
              {lengthLabel(hours, minutes)}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.5, fontWeight: "700" }}>
              {typing ? "TAP TO USE THE WHEELS" : "TAP THE TIME TO TYPE IT"}
            </Text>
          </Pressable>

          {typing ? (
            <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
              <TextInput
                value={hourText}
                onChangeText={(text) => {
                  setHourText(text.replace(/[^0-9]/g, "").slice(0, 2));
                  commit(text, 12, setHours);
                }}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                autoFocus
                style={fieldStyle(theme)}
              />
              <Text style={{ color: theme.colors.muted, fontWeight: "800", fontSize: 20 }}>:</Text>
              <TextInput
                value={minuteText}
                onChangeText={(text) => {
                  setMinuteText(text.replace(/[^0-9]/g, "").slice(0, 2));
                  commit(text, 59, setMinutes);
                }}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                style={fieldStyle(theme)}
              />
            </View>
          ) : (
            <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center" }}>
              <WheelColumn values={range(13)} value={hours} onChange={setHours} width={56} label="HOUR" big />
              <Text style={{ color: theme.colors.muted, fontSize: 20, fontWeight: "800", marginBottom: 14 }}>
                :
              </Text>
              <WheelColumn values={range(60)} value={minutes} onChange={setMinutes} width={56} label="MIN" big />
            </View>
          )}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
            {PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={`${preset}m`}
                selected={hours === 0 && minutes === preset}
                onPress={() => {
                  pickMethod("classic");
                  setPreset(preset);
                }}
              />
            ))}
          </View>

          <Button
            title={
              total === 0
                ? "Pick a length"
                : `Start ${lengthLabel(hours, minutes)} · ${method.name}`
            }
            onPress={() => onStart(total, methodId)}
            disabled={total === 0}
          />
        </Card>
      </FadeIn>

      {/* Look and music share one card, so both sit right under the timer. */}
      <FadeIn delay={90}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <StyleTab
              label="Timer look"
              hint={activeTheme.name}
              active={styleTab === "look"}
              accent={activeTheme.accent}
              onPress={() => setStyleTab("look")}
            />
            <StyleTab
              label="Music"
              hint={musicOn ? "With timer" : "Off"}
              active={styleTab === "music"}
              accent={theme.colors.accentAlt}
              onPress={() => setStyleTab("music")}
            />
          </View>

          {styleTab === "look" ? (
            <View style={{ gap: 6 }}>
              {TIMER_THEMES.map((item) => {
                const selected = timer.theme === item.id;
                const locked = item.pro && !pro;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => (locked ? onUpgrade() : onTheme(item.id))}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      borderRadius: 12,
                      backgroundColor: selected ? theme.colors.accentSoft : "transparent",
                      borderWidth: 1,
                      borderColor: selected ? theme.colors.accent : theme.colors.border,
                    }}
                  >
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 8,
                        backgroundColor: item.gradient[0],
                        borderWidth: 1,
                        borderColor: item.track,
                      }}
                    />
                    <Text style={{ flex: 1, color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
                      {item.name}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 10, fontWeight: "700" }}>
                      {locked ? "🔒 PRO" : selected ? "ON" : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Pressable
                  onPress={onToggleMusic}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: musicOn ? theme.colors.accent : theme.colors.border,
                    backgroundColor: musicOn ? theme.colors.accentSoft : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 12 }}>{musicOn ? "⏸" : "▶"}</Text>
                  <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                    {musicOn ? "Music on with timer" : "Music off with timer"}
                  </Text>
                </Pressable>
                <Text style={{ color: theme.colors.muted, fontSize: 11, flex: 1 }}>
                  {soundName(musicId)}
                </Text>
              </View>

              <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
                Music plays only while the timer runs. It stops on pause and at the end.
              </Text>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {MUSIC_CATEGORIES.map((name) => (
                  <Chip
                    key={name}
                    label={name}
                    selected={musicCategory === name}
                    onPress={() => setMusicCategory(name)}
                  />
                ))}
              </View>

              <View style={{ gap: 6 }}>
                {soundsByCategory(musicCategory).map((track) => {
                  const selected = musicId === track.id;
                  const locked = soundLocked(track.id, pro);
                  return (
                    <Pressable
                      key={track.id}
                      onPress={() => (locked ? onUpgrade() : onMusic(track.id))}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 9,
                        paddingVertical: 9,
                        paddingHorizontal: 11,
                        borderRadius: 12,
                        backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                        opacity: locked ? 0.65 : 1,
                      }}
                    >
                      <Text style={{ fontSize: 12 }}>{selected ? "✓" : "♪"}</Text>
                      <Text
                        style={{
                          flex: 1,
                          color: selected ? theme.colors.accent : theme.colors.text,
                          fontSize: 13,
                          fontWeight: "700",
                        }}
                      >
                        {track.name}
                      </Text>
                      <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                        {locked ? "🔒 PRO" : track.hint}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </Card>
      </FadeIn>

      <FadeIn delay={140}>
        <Card style={{ gap: 8 }}>
          <Pressable
            onPress={() => setMethodsOpen((value) => !value)}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
          >
            <Label>Focus method</Label>
            <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
              {method.emoji} {method.name} {methodsOpen ? "▴" : "▾"}
            </Text>
          </Pressable>

          {methodsOpen ? (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {TIMER_METHODS.map((item) => (
                  <Chip
                    key={item.id}
                    label={item.name}
                    selected={methodId === item.id}
                    locked={item.pro && !pro}
                    onPress={() => pickMethod(item.id)}
                  />
                ))}
              </View>
              <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                {method.blurb}
                {method.rest > 0 ? ` ${method.rounds} rounds of ${method.focus}/${method.rest}.` : ""}
              </Text>
            </>
          ) : (
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              {method.blurb}
              {!pro ? " Pro opens Pomodoro, 52/17, Ultradian and more." : ""}
            </Text>
          )}
        </Card>
      </FadeIn>
    </ScrollView>
  );
}

/** Big two-part switcher, so look and music both stay one tap away. */
function StyleTab({
  label,
  hint,
  active,
  accent,
  onPress,
}: {
  label: string;
  hint: string;
  active: boolean;
  accent: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 14,
        backgroundColor: active ? theme.colors.accentSoft : theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: active ? theme.colors.accent : theme.colors.border,
        gap: 3,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: active ? accent : theme.colors.muted }} />
        <Text
          style={{
            color: active ? theme.colors.text : theme.colors.textSoft,
            fontSize: 12,
            fontWeight: "800",
          }}
        >
          {label}
        </Text>
      </View>
      <Text numberOfLines={1} style={{ color: theme.colors.muted, fontSize: 10 }}>
        {hint}
      </Text>
    </Pressable>
  );
}

function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

function fieldStyle(theme: Theme) {
  return {
    width: 84,
    flexGrow: 0,
    textAlign: "center" as const,
    color: theme.colors.text,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 24,
    fontWeight: "800" as const,
  };
}
```

### `restuder/src/screens/FocusTimer.tsx`

```tsx
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MusicPanel } from "../components/MusicPanel";
import { TIMER_THEMES, timerTheme } from "../lib/timerThemes";
import { timerMethod } from "../lib/timerMethods";
import { formatTimer } from "../lib/time";
import type { SoundId, TimerMethodId, TimerPhase, TimerThemeId } from "../types";

/**
 * Full-screen timer. While it runs, nothing else of the app is on screen:
 * only the clock, the phase and the controls.
 */
export function FocusTimer({
  remaining,
  total,
  phase,
  methodId,
  round,
  paused,
  themeId,
  pro,
  musicId,
  musicPlaying,
  onPause,
  onResume,
  onStop,
  onTheme,
  onUpgrade,
  onMusic,
  onToggleMusic,
}: {
  remaining: number;
  total: number;
  phase: TimerPhase;
  methodId: TimerMethodId;
  round: number;
  paused: boolean;
  themeId: TimerThemeId;
  pro: boolean;
  musicId: SoundId;
  musicPlaying: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onTheme: (theme: TimerThemeId) => void;
  onUpgrade: () => void;
  onMusic: (id: SoundId) => void;
  onToggleMusic: () => void;
}) {
  const look = timerTheme(themeId);
  const method = timerMethod(methodId);
  const { width, height } = useWindowDimensions();
  const progress = total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 0;
  const pulse = useRef(new Animated.Value(0.35)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const [panel, setPanel] = useState<"none" | "theme" | "music">("none");

  // The dial and the digits share one size, so the time always fits inside.
  const dial = Math.round(Math.min(width - 64, height * 0.4, 300));
  const clockSize = Math.round(dial * (look.clock === "thin" ? 0.21 : 0.235));

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, [fade]);

  useEffect(() => {
    if (paused) {
      pulse.setValue(0.35);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [paused, pulse]);

  const resting = phase === "rest";
  const tint = look.accent;

  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar barStyle={look.lightBar ? "light-content" : "dark-content"} />
      <LinearGradient colors={look.gradient} style={StyleSheet.absoluteFill}>
        <SafeAreaView style={{ flex: 1, paddingHorizontal: 22 }} edges={["top", "bottom", "left", "right"]}>
          <Animated.View style={{ flex: 1, opacity: fade }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: 6,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <Animated.View
                  style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tint, opacity: pulse }}
                />
                <Text style={{ color: look.text, fontSize: 10, fontWeight: "800", letterSpacing: 2.2 }}>
                  {paused ? "PAUSED" : resting ? "BREAK" : "FOCUS"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <Pressable onPress={() => setPanel(panel === "music" ? "none" : "music")} hitSlop={12}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    {musicPlaying ? (
                      <Animated.View
                        style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tint, opacity: pulse }}
                      />
                    ) : null}
                    <Text style={{ color: look.text, fontSize: 11, fontWeight: "800", letterSpacing: 0.4 }}>
                      ♪ Music
                    </Text>
                  </View>
                </Pressable>
                <Pressable onPress={onStop} hitSlop={12}>
                  <Text style={{ color: look.soft, fontSize: 24, lineHeight: 26 }}>×</Text>
                </Pressable>
              </View>
            </View>

            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <View style={{ width: dial, height: dial }}>
                <Dial progress={progress} tint={tint} track={look.track} size={dial} />
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: dial * 0.12,
                  }}
                >
                  <Text
                    style={{
                      color: look.text,
                      fontSize: clockSize,
                      fontWeight: look.clock === "thin" ? "300" : "800",
                      letterSpacing: look.clock === "thin" ? 0 : -1.5,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatTimer(remaining)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: look.soft,
                      fontSize: 9,
                      letterSpacing: 1.2,
                      fontWeight: "700",
                      marginTop: 2,
                      textAlign: "center",
                    }}
                  >
                    {method.name.toUpperCase()}
                    {method.rounds > 1 ? ` · ${round}/${method.rounds}` : ""}
                  </Text>
                </View>
              </View>
            </View>

            <Text
              style={{
                color: look.soft,
                textAlign: "center",
                fontSize: 11,
                lineHeight: 16,
                marginBottom: 12,
              }}
            >
              {resting
                ? "Break time. The next focus block starts on its own."
                : paused
                  ? "Paused. The session waits for you."
                  : `Ends at ${endLabel(remaining)}.`}
            </Text>

            {panel === "music" ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: look.track,
                  borderRadius: 16,
                  padding: 10,
                  marginBottom: 10,
                  maxHeight: 232,
                }}
              >
                <ScrollView showsVerticalScrollIndicator={false}>
                  <MusicPanel
                    palette={{
                      text: look.text,
                      soft: look.soft,
                      track: look.track,
                      accent: look.accent,
                      accentText: look.buttonText,
                      surface: look.track,
                    }}
                    musicId={musicId}
                    playing={musicPlaying}
                    pro={pro}
                    onMusic={onMusic}
                    onToggle={onToggleMusic}
                    onUpgrade={onUpgrade}
                  />
                </ScrollView>
              </View>
            ) : null}

            {panel === "theme" ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: look.track,
                  borderRadius: 16,
                  padding: 8,
                  gap: 4,
                  marginBottom: 10,
                }}
              >
                {TIMER_THEMES.map((item) => {
                  const selected = item.id === themeId;
                  const locked = item.pro && !pro;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => (locked ? onUpgrade() : onTheme(item.id))}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingVertical: 7,
                        paddingHorizontal: 8,
                        borderRadius: 10,
                        backgroundColor: selected ? item.accent : "transparent",
                      }}
                    >
                      <View
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 6,
                          backgroundColor: item.gradient[0],
                          borderWidth: 1,
                          borderColor: item.track,
                        }}
                      />
                      <Text
                        style={{
                          flex: 1,
                          color: selected ? item.buttonText : look.text,
                          fontSize: 12,
                          fontWeight: "700",
                        }}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={{
                          color: selected ? item.buttonText : look.soft,
                          fontSize: 10,
                        }}
                      >
                        {locked ? "🔒 PRO" : selected ? "ON" : ""}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <View style={{ flexDirection: "row", gap: 10, marginBottom: 10 }}>
              <Pressable
                onPress={paused ? onResume : onPause}
                style={{
                  flex: 1,
                  paddingVertical: 15,
                  borderRadius: 999,
                  alignItems: "center",
                  backgroundColor: tint,
                }}
              >
                <Text
                  style={{ color: look.buttonText, fontWeight: "800", fontSize: 14, letterSpacing: 0.3 }}
                >
                  {paused ? "Resume" : "Pause"}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setPanel(panel === "theme" ? "none" : "theme")}
                style={{
                  paddingVertical: 15,
                  paddingHorizontal: 18,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: look.track,
                }}
              >
                <Text style={{ color: look.text, fontWeight: "700", fontSize: 13 }}>
                  Theme {panel === "theme" ? "▴" : "▾"}
                </Text>
              </Pressable>
              <Pressable
                onPress={onStop}
                style={{
                  paddingVertical: 15,
                  paddingHorizontal: 18,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: look.track,
                }}
              >
                <Text style={{ color: look.text, fontWeight: "700", fontSize: 13 }}>End</Text>
              </Pressable>
            </View>

            <Text style={{ color: look.soft, textAlign: "center", fontSize: 10, opacity: 0.7 }}>
              The timer stays in your notification panel after you close the app. A phone alert
              rings when it ends.
            </Text>
          </Animated.View>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

function endLabel(remaining: number): string {
  const at = new Date(Date.now() + remaining);
  return at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** 60 ticks around the clock. Filled ticks show how far the timer is. */
function Dial({ progress, tint, track, size }: { progress: number; tint: string; track: string; size: number }) {
  const ticks = 60;
  const filled = Math.round(progress * ticks);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {Array.from({ length: ticks }, (_, index) => {
        const major = index % 5 === 0;
        const active = index < filled;
        return (
          <View
            key={index}
            pointerEvents="none"
            style={{
              position: "absolute",
              width: size,
              height: size,
              transform: [{ rotate: `${index * 6}deg` }],
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: major ? 2.5 : 1.5,
                height: major ? size * 0.055 : size * 0.035,
                borderRadius: 2,
                backgroundColor: active ? tint : track,
                opacity: active ? 1 : 0.55,
              }}
            />
          </View>
        );
      })}
    </View>
  );
}
```

### `restuder/src/screens/TimetableScreen.tsx`

```tsx
import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button, Card, Chip, FadeIn, Label, ScreenHeader } from "../components/ui";
import { TimeWheel } from "../components/Wheel";
import { DAY_NAMES, DAY_SHORT, id, pad } from "../lib/time";
import { newClass } from "../store";
import { useTheme, type Theme } from "../theme";
import type { ClassEntry } from "../types";

const REMIND_OPTIONS = [0, 5, 10, 15, 30];

/** Subject colours. They sit on the rail of each class, so days read at a glance. */
const TONES = ["#5FE3C0", "#8FB6FF", "#FF9A5A", "#C9A5FF", "#F5C36B", "#7ED9A7"];

function toneFor(subject: string): string {
  if (!subject) return TONES[0];
  let sum = 0;
  for (let index = 0; index < subject.length; index += 1) sum += subject.charCodeAt(index);
  return TONES[sum % TONES.length];
}

function minutesOf(entry: ClassEntry): number {
  return entry.hour * 60 + entry.minute;
}

function gapLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function TimetableScreen({
  entries,
  onSave,
  onDelete,
  onToggle,
}: {
  entries: ClassEntry[];
  onSave: (entry: ClassEntry) => void;
  onDelete: (entryId: string) => void;
  onToggle: (entryId: string) => void;
}) {
  const theme = useTheme();
  const [now, setNow] = useState(() => new Date());
  const [day, setDay] = useState(new Date().getDay());
  const [editing, setEditing] = useState<ClassEntry | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  // A light tick keeps the "in X minutes" line honest.
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(timer);
  }, [flash]);

  const byDay = useMemo(
    () =>
      DAY_NAMES.map((_, index) =>
        entries
          .filter((entry) => entry.day === index)
          .sort((a, b) => minutesOf(a) - minutesOf(b)),
      ),
    [entries],
  );

  const dayEntries = byDay[day];
  const weekCount = entries.length;
  const onCount = entries.filter((entry) => entry.enabled).length;
  const totalMinutes = entries.reduce(
    (sum, entry) => sum + entry.remindBefore,
    0,
  );

  // The next class in the coming seven days, so a Sunday still looks useful.
  const next = useMemo(() => {
    for (let offset = 0; offset <= 7; offset += 1) {
      const target = (now.getDay() + offset) % 7;
      for (const entry of byDay[target]) {
        if (!entry.enabled) continue;
        const at = new Date(now);
        at.setDate(now.getDate() + offset);
        at.setHours(entry.hour, entry.minute, 0, 0);
        if (at.getTime() <= now.getTime()) continue;
        return { entry, at, target, offset };
      }
    }
    return null;
  }, [byDay, now]);

  const busiest = useMemo(() => {
    let bestDay = 0;
    let best = -1;
    byDay.forEach((list, index) => {
      if (list.length > best) {
        best = list.length;
        bestDay = index;
      }
    });
    return best > 0 ? { day: bestDay, count: best } : null;
  }, [byDay]);

  const copyDay = (to: number) => {
    const list = byDay[day];
    if (list.length === 0) return;
    list.forEach((entry) => onSave({ ...entry, id: id(), day: to }));
    setCopyOpen(false);
    setDay(to);
    setFlash(`Copied ${list.length} class${list.length === 1 ? "" : "es"} to ${DAY_NAMES[to]}.`);
  };

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 14 }}
      showsVerticalScrollIndicator={false}
    >
      <FadeIn>
        <ScreenHeader
          title="Timetable"
          subtitle="Your week, with a reminder before each class."
        />
      </FadeIn>

      {flash ? (
        <View
          style={{
            backgroundColor: theme.colors.accentSoft,
            borderRadius: 12,
            paddingVertical: 9,
            paddingHorizontal: 12,
            borderWidth: 1,
            borderColor: theme.colors.accent,
          }}
        >
          <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "700" }}>{flash}</Text>
        </View>
      ) : null}

      {/* Next class, so the screen answers "what is coming" at a glance. */}
      <FadeIn delay={40}>
        <Card glow style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: next ? theme.colors.accent : theme.colors.muted,
              }}
            />
            <Label>{next ? "Next class" : "Week"}</Label>
            <View style={{ flex: 1 }} />
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              {onCount} of {weekCount} reminders on
            </Text>
          </View>

          {next ? (
            <>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
                <Text
                  style={{
                    color: theme.colors.text,
                    fontSize: 26,
                    fontWeight: "800",
                    letterSpacing: -0.6,
                    flex: 1,
                  }}
                  numberOfLines={1}
                >
                  {next.entry.subject || "Class"}
                </Text>
                <Text
                  style={{
                    color: toneFor(next.entry.subject),
                    fontSize: 15,
                    fontWeight: "800",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {pad(next.entry.hour)}:{pad(next.entry.minute)}
                </Text>
              </View>
              <Text style={{ color: theme.colors.textSoft, fontSize: 12 }}>
                {next.offset === 0 ? "Today" : next.offset === 1 ? "Tomorrow" : DAY_NAMES[next.target]}
                {next.entry.room ? ` · Room ${next.entry.room}` : ""} · in{" "}
                {gapLabel(Math.max(1, Math.round((next.at.getTime() - now.getTime()) / 60_000)))}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Button
                  title={`Open ${DAY_NAMES[next.target].slice(0, 3)}`}
                  variant="soft"
                  compact
                  onPress={() => setDay(next.target)}
                />
                <Text style={{ color: theme.colors.muted, fontSize: 11, flex: 1 }}>
                  {next.entry.remindBefore > 0
                    ? `Reminder ${next.entry.remindBefore} min before`
                    : "Reminder at the start"}
                </Text>
              </View>
            </>
          ) : (
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
              No classes left this week. Add one and the reminder comes on its own.
            </Text>
          )}
        </Card>
      </FadeIn>

      {/* Day picker with the number of classes in each day. */}
      <FadeIn delay={70}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {DAY_SHORT.map((label, index) => {
            const active = day === index;
            const count = byDay[index].length;
            return (
              <Pressable
                key={index}
                onPress={() => setDay(index)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 12,
                  alignItems: "center",
                  gap: 3,
                  backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.accent : theme.colors.border,
                }}
              >
                <Text
                  style={{
                    color: active ? theme.colors.accentText : theme.colors.textSoft,
                    fontWeight: "800",
                    fontSize: 13,
                  }}
                >
                  {label}
                </Text>
                <View style={{ flexDirection: "row", gap: 2 }}>
                  {Array.from({ length: Math.min(3, count) }, (_, dot) => (
                    <View
                      key={dot}
                      style={{
                        width: 3,
                        height: 3,
                        borderRadius: 2,
                        backgroundColor: active ? theme.colors.accentText : theme.colors.accent,
                      }}
                    />
                  ))}
                  {count === 0 ? (
                    <View
                      style={{
                        width: 3,
                        height: 3,
                        borderRadius: 2,
                        backgroundColor: active ? theme.colors.accentText : theme.colors.border,
                      }}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </FadeIn>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Label>
          {DAY_NAMES[day]} · {dayEntries.length} class{dayEntries.length === 1 ? "" : "es"}
        </Label>
        <Pressable onPress={() => setEditing({ ...newClass(), day })} hitSlop={8}>
          <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "800" }}>+ Add</Text>
        </Pressable>
      </View>

      {dayEntries.length === 0 ? (
        <Card style={{ alignItems: "center", gap: 6, paddingVertical: 22 }}>
          <Text style={{ fontSize: 26 }}>🎓</Text>
          <Text style={{ color: theme.colors.text, fontWeight: "700" }}>
            No classes on {DAY_NAMES[day]}
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 12, textAlign: "center" }}>
            A free day. Add a class if your timetable changed.
          </Text>
          <Button
            title="Add a class"
            variant="soft"
            compact
            onPress={() => setEditing({ ...newClass(), day })}
          />
        </Card>
      ) : (
        <View style={{ gap: 8 }}>
          {dayEntries.map((entry, index) => {
            const previous = dayEntries[index - 1];
            const gap = previous ? minutesOf(entry) - minutesOf(previous) : 0;
            const showNow =
              day === now.getDay() &&
              minutesOf(entry) > nowMinutes &&
              (!previous || minutesOf(previous) <= nowMinutes);
            const tone = toneFor(entry.subject);
            return (
              <View key={entry.id} style={{ gap: 6 }}>
                {showNow ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 2 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.accent }} />
                    <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1 }}>
                      NOW {pad(now.getHours())}:{pad(now.getMinutes())}
                    </Text>
                    <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.accentSoft }} />
                  </View>
                ) : null}

                {gap >= 60 ? (
                  <Text style={{ color: theme.colors.muted, fontSize: 10, paddingLeft: 4 }}>
                    {gapLabel(gap)} free before this class
                  </Text>
                ) : null}

                <Pressable
                  onPress={() => setEditing({ ...entry })}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    backgroundColor: theme.colors.surface,
                    borderRadius: 16,
                    padding: 12,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    opacity: entry.enabled ? 1 : 0.55,
                  }}
                >
                  <View
                    style={{
                      width: 4,
                      alignSelf: "stretch",
                      borderRadius: 4,
                      backgroundColor: entry.enabled ? tone : theme.colors.border,
                    }}
                  />
                  <View style={{ width: 52 }}>
                    <Text
                      style={{
                        color: theme.colors.text,
                        fontSize: 18,
                        fontWeight: "800",
                        fontVariant: ["tabular-nums"],
                        letterSpacing: -0.4,
                      }}
                    >
                      {pad(entry.hour)}:{pad(entry.minute)}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                      {entry.remindBefore > 0 ? `-${entry.remindBefore} min` : "at start"}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.colors.text, fontWeight: "700", fontSize: 14 }}>
                      {entry.subject || "Class"}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                      {entry.room ? `Room ${entry.room}` : "No room"} · tap to edit
                    </Text>
                  </View>
                  <Switch
                    value={entry.enabled}
                    onValueChange={() => onToggle(entry.id)}
                    trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
                    thumbColor={entry.enabled ? theme.colors.accentText : theme.colors.muted}
                  />
                </Pressable>
              </View>
            );
          })}

          <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
            <Button
              title="＋ Add a class"
              onPress={() => setEditing({ ...newClass(), day })}
              style={{ flex: 1 }}
            />
            <Button title="Copy day" variant="ghost" onPress={() => setCopyOpen(true)} />
          </View>
        </View>
      )}

      {/* Week board: every day with its classes in one card. */}
      <FadeIn delay={110}>
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Label>Your week</Label>
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              {weekCount} class{weekCount === 1 ? "" : "es"}
            </Text>
          </View>

          <View style={{ gap: 7 }}>
            {DAY_NAMES.map((name, index) => {
              const list = byDay[index];
              const active = index === day;
              const width = busiest ? Math.max(6, (list.length / busiest.count) * 100) : 0;
              return (
                <Pressable
                  key={name}
                  onPress={() => setDay(index)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
                >
                  <Text
                    style={{
                      width: 30,
                      color: active ? theme.colors.accent : theme.colors.textSoft,
                      fontSize: 11,
                      fontWeight: "800",
                    }}
                  >
                    {name.slice(0, 3)}
                  </Text>
                  <View
                    style={{
                      flex: 1,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: theme.colors.ringTrack,
                      overflow: "hidden",
                    }}
                  >
                    {list.length > 0 ? (
                      <View
                        style={{
                          width: `${width}%`,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: active ? theme.colors.accent : theme.colors.accentAlt,
                          opacity: active ? 1 : 0.75,
                        }}
                      />
                    ) : null}
                  </View>
                  <Text style={{ width: 74, textAlign: "right", color: theme.colors.muted, fontSize: 10 }}>
                    {list.length === 0
                      ? "free"
                      : list.length === 1
                        ? `${pad(list[0].hour)}:${pad(list[0].minute)}`
                        : `${list.length} classes`}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={{
              height: 1,
              backgroundColor: theme.colors.border,
              marginVertical: 2,
            }}
          />

          <View style={{ flexDirection: "row", gap: 8 }}>
            <MiniStat label="On" value={`${onCount}`} />
            <MiniStat label="Busiest" value={busiest ? DAY_NAMES[busiest.day].slice(0, 3) : "—"} />
            <MiniStat
              label="Earliest"
              value={
                [...entries].sort((a, b) => minutesOf(a) - minutesOf(b))[0]
                  ? `${pad([...entries].sort((a, b) => minutesOf(a) - minutesOf(b))[0].hour)}:${pad(
                      [...entries].sort((a, b) => minutesOf(a) - minutesOf(b))[0].minute,
                    )}`
                  : "—"
              }
            />
            <MiniStat label="Reminders" value={totalMinutes > 0 ? "on" : "—"} />
          </View>
        </Card>
      </FadeIn>

      {entries.length === 0 ? (
        <Card style={{ gap: 8 }}>
          <Label>Start fast</Label>
          <Text style={{ color: theme.colors.muted, fontSize: 12, lineHeight: 18 }}>
            Add one of these, then change the time and room.
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {["Maths", "Science", "English", "Computer"].map((subject) => (
              <Chip
                key={subject}
                label={`${subject} · 09:00`}
                onPress={() =>
                  onSave({ ...newClass(), subject, hour: 9, minute: 0, day })
                }
              />
            ))}
          </View>
        </Card>
      ) : null}

      {editing ? (
        <ClassEditor
          entry={editing}
          onClose={() => setEditing(null)}
          onSave={(entry) => {
            onSave(entry);
            setEditing(null);
            setFlash(`${entry.subject || "Class"} saved.`);
          }}
          onDelete={(entryId) => {
            onDelete(entryId);
            setEditing(null);
            setFlash("Class deleted.");
          }}
        />
      ) : null}

      {copyOpen ? (
        <Modal animationType="fade" transparent visible onRequestClose={() => setCopyOpen(false)}>
          <Pressable
            onPress={() => setCopyOpen(false)}
            style={{
              flex: 1,
              backgroundColor: theme.colors.overlay,
              justifyContent: "flex-end",
            }}
          >
            <View
              style={{
                backgroundColor: theme.colors.bg,
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                padding: 18,
                gap: 12,
              }}
            >
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 16 }}>
                Copy {DAY_NAMES[day]} to
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 12 }}>
                {`The same ${dayEntries.length} class${dayEntries.length === 1 ? " goes" : "es go"} on the day you pick.`}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {DAY_NAMES.map((name, index) =>
                  index === day ? null : (
                    <Chip key={name} label={name.slice(0, 3)} onPress={() => copyDay(index)} />
                  ),
                )}
              </View>
              <Button title="Close" variant="ghost" onPress={() => setCopyOpen(false)} />
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </ScrollView>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.1, fontWeight: "800" }}>
        {label.toUpperCase()}
      </Text>
      <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800", marginTop: 2 }}>
        {value}
      </Text>
    </View>
  );
}

const SUBJECTS = ["Maths", "Science", "English", "History", "Computer", "Hindi"];

function ClassEditor({
  entry,
  onClose,
  onSave,
  onDelete,
}: {
  entry: ClassEntry;
  onClose: () => void;
  onSave: (entry: ClassEntry) => void;
  onDelete: (entryId: string) => void;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState<ClassEntry>({ ...entry });
  const patch = (update: Partial<ClassEntry>) => setDraft((current) => ({ ...current, ...update }));

  return (
    <Modal animationType="slide" visible transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.colors.overlay, justifyContent: "flex-end" }}>
        <SafeAreaView
          style={{
            backgroundColor: theme.colors.bg,
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            maxHeight: "90%",
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: theme.colors.border,
              marginTop: 8,
            }}
          />
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 16 }}>
                {entry.subject ? "Edit class" : "New class"}
              </Text>
              <Pressable onPress={onClose} hitSlop={10}>
                <Text style={{ color: theme.colors.muted, fontSize: 20 }}>×</Text>
              </Pressable>
            </View>

            <View style={{ gap: 6 }}>
              <Label>Subject</Label>
              <TextInput
                value={draft.subject}
                onChangeText={(subject) => patch({ subject })}
                placeholder="Maths, Biology, English…"
                placeholderTextColor={theme.colors.muted}
                style={inputStyle(theme)}
              />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
                {SUBJECTS.map((subject) => (
                  <Chip
                    key={subject}
                    label={subject}
                    selected={draft.subject === subject}
                    onPress={() => patch({ subject })}
                  />
                ))}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Label>Room (optional)</Label>
              <TextInput
                value={draft.room}
                onChangeText={(room) => patch({ room })}
                placeholder="B12"
                placeholderTextColor={theme.colors.muted}
                style={inputStyle(theme)}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Label>Day</Label>
              <View style={{ flexDirection: "row", gap: 5 }}>
                {DAY_SHORT.map((label, index) => {
                  const active = draft.day === index;
                  return (
                    <Pressable
                      key={index}
                      onPress={() => patch({ day: index })}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 9,
                        alignItems: "center",
                        backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: active ? theme.colors.accentText : theme.colors.textSoft,
                          fontWeight: "800",
                          fontSize: 12,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Label>Start time</Label>
              <TimeWheel
                hour={draft.hour}
                minute={draft.minute}
                onChange={(hour, minute) => patch({ hour, minute })}
                compact
              />
            </View>

            <View style={{ gap: 6 }}>
              <Label>Remind me</Label>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                {REMIND_OPTIONS.map((value) => {
                  const active = draft.remindBefore === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => patch({ remindBefore: value })}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: active ? theme.colors.accentText : theme.colors.textSoft,
                          fontWeight: "700",
                          fontSize: 12,
                        }}
                      >
                        {value === 0 ? "At start" : `${value} min before`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={{ color: theme.colors.text, fontWeight: "700", flex: 1, fontSize: 14 }}>
                Reminder on
              </Text>
              <Switch
                value={draft.enabled}
                onValueChange={(enabled) => patch({ enabled })}
                trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
                thumbColor={draft.enabled ? theme.colors.accentText : theme.colors.muted}
              />
            </View>

            <Button title="Save class" onPress={() => onSave(draft)} />
            {entry.subject ? (
              <Button title="Delete class" variant="danger" onPress={() => onDelete(draft.id)} />
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function inputStyle(theme: Theme) {
  return {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    color: theme.colors.text,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  };
}
```

### `restuder/src/lib/version.ts`

```tsx
/** The one place that knows the visible app version. */
export const APP_VERSION = "1.7.0";
```

### `restuder/app.json`

```json
{
  "expo": {
    "name": "Restuder Alarm",
    "slug": "restuder-alarm",
    "version": "1.7.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "scheme": "restuder",
    "userInterfaceStyle": "automatic",
    "newArchEnabled": true,
    "splash": {
      "image": "./assets/splash-icon.png",
      "resizeMode": "contain",
      "backgroundColor": "#170F22"
    },
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.restuder.alarm",
      "infoPlist": {
        "UIBackgroundModes": [
          "audio"
        ]
      }
    },
    "android": {
      "package": "com.restuder.alarm",
      "versionCode": 9,
      "permissions": [
        "VIBRATE",
        "POST_NOTIFICATIONS",
        "SCHEDULE_EXACT_ALARM",
        "USE_EXACT_ALARM",
        "HIGH_SAMPLING_RATE_SENSORS",
        "android.permission.RECORD_AUDIO",
        "android.permission.MODIFY_AUDIO_SETTINGS",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
        "android.permission.ACTIVITY_RECOGNITION"
      ],
      "adaptiveIcon": {
        "backgroundColor": "#170F22",
        "foregroundImage": "./assets/android-icon-foreground.png",
        "backgroundImage": "./assets/android-icon-background.png",
        "monochromeImage": "./assets/android-icon-monochrome.png"
      },
      "predictiveBackGestureEnabled": false
    },
    "web": {
      "favicon": "./assets/favicon.png",
      "bundler": "metro"
    },
    "plugins": [
      "expo-audio",
      "expo-sensors",
      [
        "expo-notifications",
        {
          "sounds": [
            "./assets/sounds/siren.wav",
            "./assets/sounds/beeps.wav",
            "./assets/sounds/chime.wav",
            "./assets/sounds/dawn.wav"
          ]
        }
      ]
    ],
    "extra": {
      "eas": {
        "projectId": "4cb07db3-7680-47c9-a6f9-6d1731e345c1"
      }
    },
    "owner": "iamdeaths-team"
  }
}
```

### `restuder/BUILD.md`

````markdown
# Android build

The app is an Expo project. Expo Build makes the APK in the cloud, so no Android
Studio is needed on your computer.

## One-time setup

1. Make a free account at https://expo.dev.
2. Open **Account settings → Access tokens → Create token**.
3. Put the token in Freebuff under **Settings → Project settings → Secrets** as
   `EXPO_TOKEN`.
4. Tell me it is saved. I run the build and give you the download link.

## Last build

- Version 1.7.0 (versionCode 9).
- APK: https://expo.dev/artifacts/eas/_KYYkbGbFyaJ5n-OIr7zNLB2Eb3iL4P66ioAkp0X8Cs.apk
- Copy in this repo: `restuder-build/restuder-alarm-1.7.0.apk`
- Build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/0517ed82-ba0f-4061-bc3f-5e794bc8f09f
- Checked: zip is complete, signed (v2), package `com.restuder.alarm`, 1.7.0, code 9, minSdk 24.

### Earlier

- Version 1.6.0 (versionCode 8).
- APK: https://expo.dev/artifacts/eas/ecYprF9f_gBwOSqw-R7AQl3jD9FTWfPo-MTYd4rluhw.apk
- Copy in this repo: `restuder-build/restuder-alarm-1.6.0.apk`
- Build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/c93ef870-9c73-4df1-b899-de126a8ed8cd
- Checked: zip is complete, signed (v2), package `com.restuder.alarm`, minSdk 24.

### Earlier builds

- 1.5.1 APK: https://expo.dev/artifacts/eas/7g7_4oh9mAfA7CosGwtey4kADCRSd_webUuI9B7zbfQ.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/2657884a-4280-4241-b168-fe1f85c14bfb)

- 1.5.0 APK: https://expo.dev/artifacts/eas/xhbPuM_bYF96LWpZMENuIfSraDwNyBpso0OJsZ6Alsw.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/4ec01f43-667b-4da9-8f56-37a7a187f0a5)

- 1.4.0 APK: https://expo.dev/artifacts/eas/lfcr5pPp49uPbPs5pW0eKRsiHY_xxTEx6Qs0V748OnU.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/73d092ba-0b3f-4ebd-95df-f76168b159ce)

- 1.3.0 APK: https://expo.dev/artifacts/eas/n6O0b1jYXQkUHmZNc0DcvC1Qmc_ye2RT5rGZDh5Tw0M.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/5891e3cf-63f6-4ad2-8426-51a393c992a6)

- 1.2.0 APK: https://expo.dev/artifacts/eas/MPbaJTt5OKNHeGlmX5LPOAp5JAXHLo2rnaBEXNRWhsc.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/d82f4fd8-bdd4-4242-9003-a750ff8e5134)

- 1.1.0 APK: https://expo.dev/artifacts/eas/M_Q0ArdXuTVxfSflXJCS2-ew9iWxq5x7mLvVmO0WVNs.apk
  (build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/4cc93c41-7492-41fe-ae6c-50d69ce3321b)

#### 1.0.0

- APK: https://expo.dev/artifacts/eas/pimCF3Bu-oYw7ROq3gE7KX4btkLxus_jU2oOr0UyPMo.apk
- Build page: https://expo.dev/accounts/iamdeaths-team/projects/restuder-alarm/builds/e6e08133-7d43-40b8-a653-73754d675f0c

## What changed in 1.7.0

- The focus timer now sits in the phone notification panel while it runs. Close the app and the
  "Focus timer · ends 15:40" notice stays there. Pause the timer and the notice says "paused".
  Stop it and the notice goes away. The notice makes no sound, so it is not an alarm.
- Music follows the timer. Pick a track in the Timer screen and turn on "Music with timer". The
  music starts when the timer starts, stops on pause, starts again on resume, and stops at the end.
  Music no longer plays on the setup screen.
- The timetable is a real screen now: a "Next class" card with the time, room and how long until it
  starts; a day strip with the class count; a "now" line in today's list; free gaps of an hour or
  more; a copy action that moves a whole day to another day; a week board with a bar for each day
  and small stats; quick subject chips; and a colour rail on each class.
- Version 1.7.0 (versionCode 9).

### Limits in this build

- A full-screen alarm over the lock screen, a block on the Home button, uninstall protection and
  a real reels blocker need native Android code. They are not in this build.
- The leaderboard is on this phone only. A board with other people needs a server.
- The panel notice cannot show a live countdown while the app is closed. It shows the end time.

## What changed in 1.6.0

- Music now plays from the full-screen running timer. Tap "♪ Music", pick a group and a track,
  and play or pause without leaving the timer.
- The focus timer keeps counting with the app closed. A phone alert rings when the time is up.
- A closed app rings the alarm as a loud alert that repeats for about seven minutes. Tap the
  alert and the full alarm screen opens with the missions.
- Back is blocked while an alarm rings.
- Two new physical missions: Walk It (step counter) and Scream It (microphone). The alarm sound
  pauses during the shout mission, so the mic hears the user.
- New Settings links: Help & FAQ with email support and feedback, and About Restuder with the
  story and a review inbox.
- Leaderboard for the last seven days, built from real wake-ups and focus minutes.
- The ring screen is full screen and hides the status bar.

### Limits in this build

- A full-screen alarm over the lock screen, a block on the Home button, uninstall protection and
  a real reels blocker need native Android code. They are not in this build.
- The leaderboard is on this phone only. A board with other people needs a server.

## What changed in 1.5.0

- The first-run walkthrough now picks the mission you tap. Before, it opened the text and
  kept Math Sprint. Now the pop-up has a "Use this mission" button.
- Every mission has a short looping demo. It plays by itself in the mission pop-up, in the
  alarm editor and in the walkthrough, so you see the game, not only words.
- The 50 wake-up quotes are longer: 10 to 15 words each, so the check takes real effort.
- Music now sits in the same card as the timer looks, under a big "Music" button. Play and
  pause, four groups, PRO locks.
- Premium look pass: glassy card tops, deeper shadows, larger screen titles, a rounded
  highlight on the active tab, and a two-part Look / Music switcher.

## What changed in 1.4.0

- Music sits under the timer, next to the timer looks. Four calm groups, 20 tracks, one free
  track in each group. Play and pause work under a focus timer.
- Only three missions show in the alarm editor. One tap opens the full list of 15.
- Tapping a mission shows a pop-up: what it is and how to play it, then Add or Remove.
- The wake-up check asks you to type a quote, not to play the alarm missions. 50 short
  motivating lines. When the check turns on, a picker opens and you choose the line.
- Morning report is now useful: today status, streak, best streak, plan met, 7 days with
  wake times, week over week change, average and earliest time, most used mission, and a
  next step list.
- One sign-in field for email or phone. A letter starts email mode, a digit starts phone
  mode and the keyboard changes. The test code 101 is typed in the same field.
- The Pro screen is a Free and Pro comparison table, with plans at ₹149 a month and
  ₹1,499 a year (₹289 saved).
- Sound preview no longer stops after a second: each new preview clears the old stop timer.

## What changed in 1.3.0

- No seconds anywhere. The timer wheels and the typing pad pick hours and minutes only.
- The running timer fits its text inside the ring. One "Theme" button opens the full look
  list, so all six looks are in one place, on the timer screen too.
- 20 new calm music tracks in four groups: Lo-fi, Soft, Nature and Study. One track in each
  group is free; the other 16 need Pro. Sound groups open one at a time.
- Light theme added: Ivory (warm paper and bronze). Midnight, Ember and Aurora stay.
- Sign-in screen: Google (demo in this build), email and phone shown as coming soon, and the
  test code 101. The terms box must be ticked before any sign-in works.
- Terms & Conditions page, linked from sign-in and from the bottom of Settings.
- First-run walkthrough: time, repeat, mission, music, then set the alarm.
- Smaller interface: mission and sound options are small chips, tighter cards and rows.
- The bottom tab bar keeps clear of the phone navigation bar.

## What changed in 1.2.0

- New premium colour set. Daylight is gone. The three themes are Midnight (deep ink and
  mint), Ember (warm charcoal and copper) and Aurora (night violet, teal and rose).
- The timer is one panel: the big time, the wheels, the presets and the method live in
  one card. Tap the time to type it. The wheels scroll with no nested-scroll fight.
- Focus methods: Pomodoro 25/5, 52/17, Ultradian 90, Study 45 and Deep 120. Classic is
  free; the rest need Pro. Focus and break blocks advance on their own.
- Full-screen timer: while a timer runs, the app shows only the timer. Five timer looks
  (Ink is free, four are Pro), 60-tick progress ring, pause, end and theme swap.
- Every time wheel opens its typing pad when you tap the time itself.
- Gradient buttons, soft glows, fade-in and press animations, a bigger clock, cleaner
  alarm cards and smaller text in lists.
- The class editor is a bottom sheet with a height limit, so the header stays in view.

## What changed in 1.1.0

- Themes work with every screen: the Pro page and the mission panel use readable colours in
  Midnight, Daylight and Aurora.
- 30 bundled sounds in 4 groups (Alarms, Trending, Memes, Calm), plus sounds from your own phone.
- Mission and sound lists start with 4 rows and open with the arrow.
- Wheel pickers with a type-in option for the alarm time, the timer and the timetable.
- School timetable with a reminder before each class.
- Smaller text, buttons and cards across the app.
- Math mission shows the sum and has a number pad. New "Loud mode" keeps full volume.

Sounds are generated by `node scripts/make-sounds.mjs`.
The 20 calm music tracks are generated by `node scripts/make-music.mjs`.

## Build commands

```bash
cd restuder
EAS_NO_VCS=1 npx eas-cli@latest build --platform android --profile preview
```

`EAS_NO_VCS=1` is needed here, because the folder has files that are not in a
commit yet.

`preview` makes an APK. `production` makes an `.aab` for Google Play.

## Install on the phone

1. Open the build link on the phone, or scan the QR code in the terminal.
2. Allow "Install unknown apps" for the browser when Android asks.
3. Open the APK and install.

## What to test on the phone

- **Sounds:** Settings → *Ring now*. Then Alarms → edit an alarm → pick each
  sound. The phone must be off silent mode for the full test.
- **Shake mission:** make an alarm with only the *Shake* mission, then
  Settings → *Ring now* does not use it; use a real alarm 2 minutes ahead.
- **Background reminder:** Settings → *Send test reminder*, then close the app
  or lock the phone. The reminder uses the bundled siren sound. Android may also
  need **Alarms & reminders** permission: Settings → Apps → Restuder Alarm →
  Alarms & reminders → Allow.

## Notes

- The in-app alarm needs the app open. The notification is the backup for a
  closed app.
- AGENTS.md rules apply: do not edit `android/` by hand. Set native options in
  `app.json` and config plugins.
````
