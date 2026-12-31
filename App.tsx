import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  Vibration,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AlarmToast, type ToastState } from "./src/components/AlarmToast";
import { Reveal } from "./src/components/motion";
import { TopPopdown } from "./src/components/TopPopdown";
import { AlarmSetup } from "./src/screens/AlarmSetup";
import { AlarmEditor } from "./src/screens/AlarmEditor";
import { ExploreScreen, type ExploreTool } from "./src/screens/ExploreScreen";
import { ProScreen } from "./src/screens/ProScreen";
import { FocusTimer } from "./src/screens/FocusTimer";
import { HomeScreen } from "./src/screens/HomeScreen";
import { InsightsScreen } from "./src/screens/InsightsScreen";
import { LoginScreen } from "./src/screens/LoginScreen";
import { Onboarding } from "./src/screens/Onboarding";
import { ProModal } from "./src/screens/ProModal";
import { Ringing } from "./src/screens/Ringing";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { SleepScreen } from "./src/screens/SleepScreen";
import { TimerScreen } from "./src/screens/TimerScreen";
import { TimetableScreen } from "./src/screens/TimetableScreen";
import { WakeCheckOverlay } from "./src/screens/WakeCheckOverlay";
import { StoreProvider, newAlarm, useStore } from "./src/store";
import { ThemeContext, useTheme } from "./src/theme";
import { confirmAction, note } from "./src/lib/feedback";
import {
  HAS_NATIVE_ENGINE,
  cancelNativeWakeCheck,
  engineStatus,
  nativeRinging,
  openEngineSettings,
  scheduleNativeWakeCheck,
  setImmersive,
  snoozeNativeAlarm,
  stopNativeAlarm,
  syncNativeAlarms,
  testNativeAlarm,
  type EngineStatus,
  type RingingAlarm,
} from "./src/lib/alarmEngine";
import {
  cancelWakeCheckNotice,
  scheduleWakeCheckNotice,
  sendTestNotification,
  setupNotifications,
  syncNotifications,
} from "./src/lib/notifications";
import { setCustomSoundList } from "./src/lib/sounds";
import { startAmbient, stopSound } from "./src/lib/sound";
import { timerMethod } from "./src/lib/timerMethods";
import { pickSurpriseMission } from "./src/lib/surprise";
import { isMissionId } from "./src/missions/catalog";
import { isAlarmLocked } from "./src/lib/alarmLock";
import { randomQuote } from "./src/lib/quotes";
import { isPro, resolveTheme } from "./src/lib/premium";
import { startCrashReporting } from "./src/lib/crash";
import { applyAppLogo } from "./src/lib/appIcon";
import { isProSettings, withEntitlement } from "./src/lib/entitlements";
import { SUPABASE_CONFIGURED } from "./src/config";
import mobileAds from "react-native-google-mobile-ads";
import { requestConsent } from "./src/services/consent";
import { startSupabaseAutoRefresh } from "./src/lib/supabase";
import { authService, completeOAuthCallback } from "./src/services/auth";
import { deleteAccount } from "./src/services/account";
import { fetchMyEntitlement, submitWakeEvent } from "./src/services/backend";
import { referralService } from "./src/services/referral";
import { claimRewardedProDay } from "./src/services/rewardedPro";
import {
  focusLengthMs,
  longBreakMs,
  nextBreakKind,
  shortBreakMs,
} from "./src/lib/pomodoro";
import { alarmTime, fireKey, id, nextOccurrence } from "./src/lib/time";
import type {
  Account,
  Alarm,
  MissionId,
  RingPayload,
  SoundId,
  TimerMethodId,
  TimerState,
  TimerThemeId,
} from "./src/types";

setupNotifications();
startCrashReporting();

const EMPTY_TIMER: TimerState = {
  total: 0,
  endsAt: null,
  pausedLeft: null,
  method: "classic",
  phase: "focus",
  round: 1,
  theme: "ink",
  breakKind: null,
  focusLeft: null,
  cycles: 0,
  sinceLongBreak: 0,
  sessionId: "",
  startedAt: null,
};

type Tab = "alarms" | "explore" | "stats" | "pro" | "settings";

/** The bar holds the five main places, in the order a new user needs them. */
const TABS: { id: Tab; label: string; icon: keyof typeof Ionicons.glyphMap; iconOn: keyof typeof Ionicons.glyphMap }[] = [
  { id: "alarms", label: "Alarms", icon: "alarm-outline", iconOn: "alarm" },
  { id: "explore", label: "Explore", icon: "compass-outline", iconOn: "compass" },
  { id: "stats", label: "Stats", icon: "stats-chart-outline", iconOn: "stats-chart" },
  { id: "pro", label: "Pro", icon: "sparkles-outline", iconOn: "sparkles" },
  { id: "settings", label: "Settings", icon: "settings-outline", iconOn: "settings" },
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
    startMorningLaunch,
    recordQuest,
    recordBreath,
    resetAll,
  } = useStore();

  const insets = useSafeAreaInsets();

  // Every Pro gate reads this one value. The central entitlement decides it.
  const pro = isPro(state.settings);

  // One resolver turns the saved choice into colours. A Pro theme never
  // applies without Pro, even when an old save holds it.
  const systemDark = useColorScheme() === "dark";
  const theme = useMemo(
    () => resolveTheme(state.settings, pro, systemDark),
    [state.settings, pro, systemDark],
  );

  // A launcher icon change is native and instant. Free users stay on black.
  useEffect(() => {
    void applyAppLogo(pro ? state.settings.appLogo : "black");
  }, [pro, state.settings.appLogo]);

  const [now, setNow] = useState(() => new Date());
  /** Id of the Wake-up Check notice that was tapped, or "first" for the next check. */
  const [openCheckId, setOpenCheckId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("alarms");
  /** A focus, sleep or timetable tool opened from Explore. */
  const [tool, setTool] = useState<ExploreTool | null>(null);
  const [ring, setRing] = useState<RingPayload | null>(null);
  const [snoozeUsed, setSnoozeUsed] = useState(0);
  const [editing, setEditing] = useState<Alarm | null>(null);
  const [proOpen, setProOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  /** Real Android alarm state, read from the native engine. */
  const [engine, setEngine] = useState<EngineStatus | null>(null);
  /** The branded top toast after an alarm is saved or fails to save. */
  const [toast, setToast] = useState<ToastState | null>(null);
  /** The user wants calm music under the timer. Audio only runs with the timer. */
  const [musicOn, setMusicOn] = useState(false);
  /** Bumped after an alarm or snooze, so the phone reminders are rebuilt. */
  const [syncTick, setSyncTick] = useState(0);
  /** Sleep soundscape state. Audio only runs on the Sleep screen. */
  const [sleepOn, setSleepOn] = useState(false);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);

  // Start the Google Mobile Ads SDK, then ask for UMP consent. Running consent
  // before the SDK is ready can throw on some Android builds.
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        await mobileAds().initialize();
      } catch {
        // Continue; consent can still run without a successful init.
      }
      if (!live) return;
      try {
        await requestConsent();
      } catch {
        // Consent is optional and must never crash the app.
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  /** Last surprise mission, so two rings in a row differ. */
  const lastSurprise = useRef<MissionId | undefined>(undefined);
  // A stable handler, so the breathing timer is not restarted on each tick.
  const handleBreathDone = useCallback(() => recordBreath(), [recordBreath]);

  /** Keep local alarms and settings when a guest signs in. */
  const applySignedIn = useCallback(
    (account: Account, referralCode?: string) => {
      setAccount(account);
      setAcceptedTerms(true);
      setLoginOpen(false);
      if (referralCode) {
        void referralService(account)
          .recordReferral(referralCode)
          .then((result) => setNotice(result.message))
          .catch(() => undefined);
      }
    },
    [setAccount, setAcceptedTerms],
  );

  // Restore a saved Supabase session, then follow later sign-in/sign-out events.
  useEffect(() => {
    if (!ready || !SUPABASE_CONFIGURED) return;
    let live = true;
    const stop = startSupabaseAutoRefresh();
    const service = authService();
    const unsubscribe = service.onAccountChange((account, event) => {
      if (!live) return;
      if (account) {
        setAccount(account);
        return;
      }
      if (event === "signed_out") {
        setAccount(null);
      }
    });
    service
      .currentAccount()
      .then((account) => {
        if (live && account) {
          setAccount(account);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
      unsubscribe();
      stop();
    };
  }, [ready, setAccount]);

  // The browser normally returns the session. A cold-start deep link does too.
  useEffect(() => {
    if (!ready || !SUPABASE_CONFIGURED) return;
    let live = true;
    const handle = (url: string | null) => {
      if (!url || !url.includes("auth/callback")) return;
      void completeOAuthCallback(url).then((account) => {
        if (live && account) applySignedIn(account);
      });
    };
    const sub = Linking.addEventListener("url", (event) => handle(event.url ?? null));
    Linking.getInitialURL()
      .then((url) => handle(url ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
      sub.remove();
    };
  }, [ready, applySignedIn]);

  // Read the server entitlement. On a network error, keep the cached expiry.
  useEffect(() => {
    if (!state.account?.id || !SUPABASE_CONFIGURED) return;
    let live = true;
    fetchMyEntitlement()
      .then((entitlement) => {
        if (!live || entitlement === undefined) return;
        setSettings(withEntitlement(entitlement ?? { source: "free" }));
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [state.account?.id, setSettings]);

  // A tool screen is one level deep. Back closes it before it leaves the app.
  useEffect(() => {
    if (!tool) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setTool(null);
      return true;
    });
    return () => sub.remove();
  }, [tool]);

  const dueCheck = state.checks.find((check) => check.at <= now.getTime()) ?? null;
  const activeCheck =
    dueCheck ??
    (openCheckId
      ? state.checks.find((check) => (openCheckId === "first" ? true : check.id === openCheckId)) ??
        state.checks[0] ??
        null
      : null);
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

  // Android may kill the app in the background, and the clock can change while
  // it is away. A rebuild of the reminders on return keeps alarm times right.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active") setSyncTick((value) => value + 1);
    });
    return () => sub.remove();
  }, []);

  // On Android the native engine owns every alarm, so the app does not run a
  // second copy of the alarm clock. Only the web preview uses this loop.
  useEffect(() => {
    if (!ready || ring || activeCheck || HAS_NATIVE_ENGINE) return;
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
    setRing(ringFrom(due));
  }, [now, ready, ring, activeCheck, state.alarms, setAlarms]);

  // Move the timer through focus, break and Pomodoro phases, then alert.
  // Every phase ends from a saved timestamp, so a closed app or a recreated
  // screen still lands on the right phase.
  useEffect(() => {
    if (ring || activeCheck) return;
    const timer = state.timer;
    if (timer.endsAt === null || now.getTime() < timer.endsAt) return;
    const settings = state.settings;

    if (timer.phase === "focus") {
      addFocus(timer.total / 60_000);
      if (settings.pomodoroVibrate) Vibration.vibrate(400);
      const cycles = timer.cycles + 1;
      const sinceLongBreak = timer.sinceLongBreak + 1;
      const kind = nextBreakKind(settings, timer.method, sinceLongBreak);
      if (kind === null) {
        // A single-block timer: one alert, then it is done.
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
        return;
      }
      const length = kind === "long" ? longBreakMs(settings, timer.method) : shortBreakMs(settings, timer.method);
      const auto = settings.pomodoroAutoStartBreaks;
      setTimer({
        ...timer,
        phase: "rest",
        breakKind: kind,
        total: length,
        endsAt: auto ? Date.now() + length : null,
        pausedLeft: auto ? null : length,
        cycles,
        sinceLongBreak,
        focusLeft: null,
      });
      setSyncTick((value) => value + 1);
      return;
    }

    // A break just ended. A manual break always returns to the saved focus
    // time; a cycle break follows the automatic-start setting.
    if (settings.pomodoroVibrate) Vibration.vibrate(400);
    const nextLength =
      timer.breakKind === "manual"
        ? Math.max(1000, timer.focusLeft ?? focusLengthMs(settings, timer.method))
        : focusLengthMs(settings, timer.method);
    const autoFocus = timer.breakKind === "manual" || settings.pomodoroAutoStartFocus;
    setTimer({
      ...timer,
      phase: "focus",
      breakKind: null,
      focusLeft: null,
      total: nextLength,
      endsAt: autoFocus ? Date.now() + nextLength : null,
      pausedLeft: autoFocus ? null : nextLength,
      round: timer.round + 1,
      sinceLongBreak: timer.breakKind === "long" ? 0 : timer.sinceLongBreak,
    });
    setSyncTick((value) => value + 1);
  }, [now, ring, activeCheck, state.timer, state.settings, setTimer, addFocus]);

  /** Start a manual break. The exact focus time left is saved first. */
  const startBreak = useCallback(
    (minutes: number) => {
      setTimer((current) => {
        if (current.phase !== "focus") return current;
        const left =
          current.endsAt !== null
            ? Math.max(0, current.endsAt - Date.now())
            : current.pausedLeft ?? 0;
        const length = Math.max(1, Math.round(minutes)) * 60_000;
        return {
          ...current,
          phase: "rest",
          breakKind: "manual",
          focusLeft: left,
          total: length,
          endsAt: Date.now() + length,
          pausedLeft: null,
        };
      });
      setSyncTick((value) => value + 1);
    },
    [setTimer],
  );

  /** End a break early. A manual break resumes the exact saved focus time. */
  const skipBreak = useCallback(() => {
    setTimer((current) => {
      if (current.phase !== "rest") return current;
      const left =
        current.breakKind === "manual"
          ? Math.max(1000, current.focusLeft ?? focusLengthMs(state.settings, current.method))
          : focusLengthMs(state.settings, current.method);
      return {
        ...current,
        phase: "focus",
        breakKind: null,
        focusLeft: null,
        total: left,
        endsAt: Date.now() + left,
        pausedLeft: null,
        sinceLongBreak: current.breakKind === "long" ? 0 : current.sinceLongBreak,
      };
    });
    setSyncTick((value) => value + 1);
  }, [setTimer, state.settings]);

  // Bring back a snoozed alarm. Android owns snoozes where the engine exists.
  useEffect(() => {
    if (ring || activeCheck || HAS_NATIVE_ENGINE) return;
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
    syncNotifications(state.alarms, state.timetable, state.timer, state.settings);
  }, [ready, signature, state.alarms, state.timetable, state.timer, state.settings]);

  const refreshEngine = useCallback(async () => {
    if (!HAS_NATIVE_ENGINE) return;
    setEngine(await engineStatus());
  }, []);

  // Give Android the whole alarm list after every change. Android keeps the
  // alarms, so they ring when this JavaScript runtime is gone.
  const nativeSignature = `${state.alarms
    .map(
      (alarm) =>
        `${alarm.id}-${alarm.enabled}-${alarm.hour}-${alarm.minute}-${alarm.days.join(".")}-${alarm.sound}-${alarm.label}-${alarm.missions.join(".")}-${alarm.difficulty}-${JSON.stringify(alarm.missionTargets ?? {})}-${alarm.snoozeMin}-${alarm.snoozeLimit}-${alarm.ramp}-${alarm.loud}-${alarm.wakeCheck}-${alarm.checkDelay}`,
    )
    .join("|")}::${state.settings.extremeWake}-${state.settings.wakeStartVolume}-${state.settings.wakeRampSeconds}-${state.settings.wakeMaxVolume}-${state.settings.ringFullScreen}-${state.settings.ringDurationMin}-${state.settings.haptics}-${state.settings.boostSystemVolume}-${state.settings.customSounds
    .map((sound) => sound.uri)
    .join(",")}`;
  const lastNative = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !HAS_NATIVE_ENGINE) return;
    if (lastNative.current === nativeSignature) return;
    lastNative.current = nativeSignature;
    void syncNativeAlarms(state.alarms, state.settings).then(() => refreshEngine());
  }, [ready, nativeSignature, refreshEngine, state.alarms, state.settings]);

  /**
   * Open the ring screen for an alarm. When Android is already ringing it, the
   * payload is built from the native ring state, so the app never starts a
   * second sound player on top of the native service.
   */
  const presentAlarm = async (alarmId?: string) => {
    if (HAS_NATIVE_ENGINE) {
      const ringing = await nativeRinging();
      if (ringing && ringing.wakeCheckId) {
        setOpenCheckId(ringing.wakeCheckId);
        return;
      }
      if (ringing && (!alarmId || ringing.id === alarmId)) {
        const alarm = state.alarms.find((item) => item.id === ringing.id);
        setSnoozeUsed(ringing.snoozeCount ?? 0);
        setRing(ringFromNative(ringing, alarm));
        return;
      }
    }
    const alarm = alarmId ? state.alarms.find((item) => item.id === alarmId) : undefined;
    if (!alarm) return;
    setSnoozeUsed(0);
    setRing(ringFrom(alarm));
  };

  // Android can ring with the app closed. When it does, the ring screen opens
  // and takes over the same mission state, without starting a second player.
  useEffect(() => {
    if (!ready || !HAS_NATIVE_ENGINE) return;
    let live = true;
    const check = async () => {
      const ringing = await nativeRinging();
      if (!live || !ringing) return;
      // A Wake-up Check ring opens the quote screen, not the alarm screen.
      if (ringing.wakeCheckId) {
        setOpenCheckId(ringing.wakeCheckId);
        // If the check is no longer in the saved state, stop the ring so it
        // can never run with nothing on screen to finish it.
        if (ready && !state.checks.some((item) => item.id === ringing.wakeCheckId)) {
          void cancelNativeWakeCheck(ringing.wakeCheckId);
        }
        return;
      }
      setSnoozeUsed(ringing.snoozeCount ?? 0);
      setRing((current) => {
        if (current && current.alarmId === ringing.id) return current;
        const alarm = state.alarms.find((item) => item.id === ringing.id);
        return ringFromNative(ringing, alarm);
      });
    };
    const tick = setInterval(() => void check(), 3000);
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active") {
        void check();
        void refreshEngine();
      }
    });
    void check();
    return () => {
      live = false;
      clearInterval(tick);
      sub.remove();
    };
  }, [ready, state.alarms, state.checks, state.settings.surpriseMissions, refreshEngine]);

  // The ring screen takes the whole display. The bars come back afterwards.
  const ringingNow = ring !== null;
  useEffect(() => {
    if (!HAS_NATIVE_ENGINE) return;
    void setImmersive(ringingNow);
    return () => {
      void setImmersive(false);
    };
  }, [ringingNow]);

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

  const completeRing = (missionSeconds?: number) => {
    if (!ring) return;
    stopSound();
    void stopNativeAlarm(ring.alarmId ?? null);
    // Only an alarm counts as a wake-up. A finished timer must not raise the
    // streak or the wake-up count.
    if (ring.kind === "alarm") {
      const snoozes = ring.snoozes ?? snoozeUsed;
      addWakeLog(ring.missions, { snoozes, missionSeconds });
      // Signed-in users also send the raw event for the server leaderboard.
      // The alarm never waits for this network call.
      if (state.account?.id) {
        void submitWakeEvent({
          alarmId: ring.alarmId,
          missions: ring.missions,
          snoozes,
          missionSeconds,
        }).catch(() => undefined);
        // A completed alarm may qualify a pending referral for this account.
        void referralService(state.account).completeFirstAlarm(state.account).catch(() => undefined);
      }
    }
    if (ring.alarmId && ring.once) {
      setAlarms((list) =>
        list.map((alarm) => (alarm.id === ring.alarmId ? { ...alarm, enabled: false } : alarm)),
      );
    }
    if (ring.kind === "alarm" && ring.wakeCheck) {
      // The quote is random and is never chosen by the user.
      const quote = randomQuote();
      const at = Date.now() + Math.max(1, ring.checkDelay) * 60_000;
      const checkId = id();
      setChecks((list) => [
        ...list,
        { id: checkId, at, ring: { ...ring, id: id(), wakeQuote: quote.id } },
      ]);
      // Android rings the check at the exact time: full-screen notice, loud
      // looping sound, until the quote is typed. The status bar notice shows
      // the quote right away, so the user can finish the check early.
      void (async () => {
        const nativeScheduled = await scheduleNativeWakeCheck(checkId, at, ring.sound);
        const scheduled = await scheduleWakeCheckNotice(at, quote.text, checkId, !nativeScheduled);
        if (!scheduled) {
          const message = "Wake-up Check is set. Allow notifications to get the status bar reminder.";
          setNotice(message);
          note("Allow notifications", message);
        }
      })();
    }
    setSnoozeUsed(0);
    setRing(null);
    setSyncTick((value) => value + 1);
  };

  const snooze = () => {
    if (!ring) return;
    if (ring.alarmId) void snoozeNativeAlarm(ring.alarmId, ring.snoozeMin);
    const used = snoozeUsed + 1;
    // Android holds the snoozed alarm. A second copy in the app would ring twice.
    if (!HAS_NATIVE_ENGINE) {
      setSnoozes((list) => [
        ...list,
        { id: id(), at: Date.now() + ring.snoozeMin * 60_000, ring: { ...ring, snoozes: used }, used },
      ]);
    }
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
      const data = response.notification.request.content.data as
        | { alarmId?: string; screen?: string; checkId?: string }
        | null;
      if (data?.alarmId) {
        void presentAlarm(data.alarmId);
        return;
      }
      // A notice that is not an alarm opens the screen it belongs to.
      if (data?.screen === "wake-check") {
        // The Wake-up Check notice opens the check at once, even before its
        // time. The quote is the random one saved with the check.
        setOpenCheckId(data.checkId || "first");
      } else if (data?.screen === "settings") setTab("settings");
      else if (data?.screen === "pro") setTab("pro");
      else if (data?.screen === "stats") setTab("stats");
      else if (data?.screen === "explore") {
        setTab("explore");
        setTool(null);
      }
    };
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) open(response);
      })
      .catch(() => undefined);
    return () => sub.remove();
  }, [ready, state.alarms, state.settings.surpriseMissions]);

  // The alarm notification opens rewakey://alarm/<id>. This puts the ring
  // screen in front at once, without waiting for the three-second poll.
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const openUrl = (url: string | null) => {
      if (!url || !live) return;
      // A Wake-up Check ring opens the typing screen for that exact check.
      const wake = url.match(/rewakey:\/\/wake-check\/([^/?#]+)/);
      if (wake) {
        setOpenCheckId(decodeURIComponent(wake[1]));
        return;
      }
      const match = url.match(/rewakey:\/\/alarm\/([^/?#]+)/);
      if (!match) return;
      const alarmId = decodeURIComponent(match[1]);
      void presentAlarm(alarmId);
    };
    const sub = Linking.addEventListener("url", (event) => openUrl(event.url ?? null));
    Linking.getInitialURL()
      .then((url) => openUrl(url ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
      sub.remove();
    };
    // ringFrom is rebuilt on each render, but the listener only needs the
    // latest alarms, so this dependency list is enough.
  }, [ready, state.alarms, state.settings.surpriseMissions]);

  const simulateRing = () => {
    setSnoozeUsed(0);
    setRing({
      id: id(),
      kind: "alarm",
      title: "Ring test",
      label: "Sound check",
      sound: "siren",
      // The test uses a fixed mission, so it is never blocked by a sensor.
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

  /** Build the ring payload, with a random mission when surprises are on. */
  const ringFrom = (alarm: Alarm): RingPayload => {
    const payload = toRing(alarm);
    if (state.settings.surpriseMissions) {
      // The surprise pool is the alarm's own missions, so a chosen mission is
      // never swapped for an unrelated game.
      const mission = pickSurpriseMission(alarm.missions, lastSurprise.current);
      lastSurprise.current = mission;
      payload.missions = [mission];
    }
    return payload;
  };

  /**
   * Build the ring payload from the alarm Android actually started. The stable
   * mission ids come from the native alarm, so the selected game opens, and an
   * unsupported id is passed through to be reported on the ring screen.
   */
  const ringFromNative = (ringing: RingingAlarm, alarm?: Alarm): RingPayload => ringPayloadFromNative(ringing, alarm);

  // Sleep soundscape audio. It stops on pause, on a tab change and on a ring.
  const sleepAudio = useRef<SoundId | null>(null);
  useEffect(() => {
    const live = sleepOn && tool === "sleep" && tab === "explore" && !ring && !timerActive;
    if (!live) {
      if (sleepAudio.current !== null) {
        sleepAudio.current = null;
        stopSound();
      }
      return;
    }
    if (sleepAudio.current !== state.settings.sleepTrack) {
      sleepAudio.current = state.settings.sleepTrack;
      void startAmbient(state.settings.sleepTrack);
    }
  }, [sleepOn, tab, ring, timerActive, state.settings.sleepTrack]);

  // The sleep timer stops the sound on its own, even if the screen is idle.
  useEffect(() => {
    if (sleepEndsAt === null) return;
    const tick = setInterval(() => {
      if (Date.now() < sleepEndsAt) return;
      setSleepEndsAt(null);
      setSleepOn(false);
      stopSound();
      sleepAudio.current = null;
    }, 1000);
    return () => clearInterval(tick);
  }, [sleepEndsAt]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.bg }}>
        <ActivityIndicator color={theme.colors.accent} />
        <Text style={{ color: theme.colors.muted, marginTop: 12, fontSize: 13 }}>
          Waking up ReWakey…
        </Text>
      </View>
    );
  }

  // The alarm must show even before sign-in, onboarding or permission setup.
  // This early return keeps the ring screen above every other gate.
  if (ring) {
    return (
      <ThemeContext.Provider value={theme}>
        <StatusBar style="light" hidden />
        <Ringing
          ring={ring}
          snoozeUsed={snoozeUsed}
          haptics={state.settings.haptics}
          backgroundSource={
            state.settings.alarmBackground === "photo" && state.settings.alarmBackgroundPhoto
              ? { uri: state.settings.alarmBackgroundPhoto }
              : state.settings.alarmBackground === "free:sunrise"
              ? require("./assets/backgrounds/free-sunrise.jpg")
              : state.settings.alarmBackground === "free:night"
              ? require("./assets/backgrounds/free-night.jpg")
              : state.settings.alarmBackground === "free:meadow"
              ? require("./assets/backgrounds/free-meadow.jpg")
              : state.settings.alarmBackground === "pro:aurora" && isProSettings(state.settings)
              ? require("./assets/backgrounds/pro-aurora.jpg")
              : state.settings.alarmBackground === "pro:ocean" && isProSettings(state.settings)
              ? require("./assets/backgrounds/pro-ocean.jpg")
              : undefined
          }
          onComplete={completeRing}
          onSnooze={snooze}
          onEmergency={() => {
            if (!ring) return;
            stopSound();
            void stopNativeAlarm(ring.alarmId ?? null);
            setSnoozeUsed(0);
            setRing(null);
            setSyncTick((value) => value + 1);
          }}
        />
      </ThemeContext.Provider>
    );
  }

  if (loginOpen) {
    return (
      <ThemeContext.Provider value={theme}>
        <StatusBar style={theme.colors.isDark ? "light" : "dark"} />
        <LoginScreen
          acceptedTerms={state.acceptedTerms}
          onAcceptTerms={setAcceptedTerms}
          onSignedIn={applySignedIn}
          onClose={() => setLoginOpen(false)}
        />
      </ThemeContext.Provider>
    );
  }

  // An account is required. Guest mode is no longer an entry path; old guest
  // saves are treated as signed out and sent back to sign-in.
  if (!state.account) {
    return (
      <ThemeContext.Provider value={theme}>
        <StatusBar style={theme.colors.isDark ? "light" : "dark"} />
        <LoginScreen
          acceptedTerms={state.acceptedTerms}
          onAcceptTerms={setAcceptedTerms}
          onSignedIn={applySignedIn}
        />
      </ThemeContext.Provider>
    );
  }

  // First run: permissions first, then one quick alarm, then the home screen.
  if (!state.settings.setupDone) {
    return (
      <ThemeContext.Provider value={theme}>
        <StatusBar style={theme.colors.isDark ? "light" : "dark"} />
        <AlarmSetup
          settings={state.settings}
          onSettings={setSettings}
          onDone={() => setSettings({ setupDone: true })}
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
          onEmailOptIn={(emailOptIn) => setSettings({ emailOptIn, emailOptInAt: emailOptIn ? Date.now() : undefined })}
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
          settings={state.settings}
          account={state.account}
          onEntitlement={(entitlement) => setSettings(withEntitlement(entitlement))}
          onClose={() => setProOpen(false)}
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
          <Reveal key={timerActive ? "focus" : tool ?? tab} style={{ flex: 1 }}>
          {timerActive ? (
            <FocusTimer
              remaining={timerRemaining(state.timer)}
              total={state.timer.total}
              phase={state.timer.phase}
              methodId={state.timer.method}
              round={state.timer.round}
              paused={state.timer.endsAt === null}
              themeId={state.timer.theme}
              pro={pro}
              breakKind={state.timer.breakKind}
              cycles={state.timer.cycles}
              sinceLongBreak={state.timer.sinceLongBreak}
              longBreakAfter={state.settings.pomodoroLongBreakAfter}
              onBreak={startBreak}
              onSkipBreak={skipBreak}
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
              progress={state.progress}
              pro={pro}
              onNew={() => setEditing(newAlarm(state.settings))}
              onOpenTimer={() => {
                setTab("explore");
                setTool("focus");
              }}
              onOpenSettings={() => setTab("settings")}
              onMorningLaunch={() => {
                startMorningLaunch();
                setTab("explore");
                setTool("focus");
              }}
              onEdit={(alarm) => {
                if (isAlarmLocked(alarm)) {
                  note("Alarm locked", "It cannot be edited until it rings.");
                  return;
                }
                setEditing(alarm);
              }}
              onToggle={(alarm) => toggleAlarm(alarm.id)}
              onUpgrade={() => setProOpen(true)}
              onOpenInsights={() => setTab("stats")}
              accountName={state.account?.name ?? "Guest"}
            />
          ) : tool === "focus" ? (
            <View style={{ flex: 1 }}>
              <ToolBar title="Focus timer" onBack={() => setTool(null)} />
            <TimerScreen
              timer={state.timer}
              pro={pro}
              settings={state.settings}
              onSettings={setSettings}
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
                  breakKind: null,
                  focusLeft: null,
                  cycles: 0,
                  sinceLongBreak: 0,
                  sessionId: id(),
                  startedAt: Date.now(),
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
            </View>
          ) : tool === "sleep" ? (
            <View style={{ flex: 1 }}>
              <ToolBar title="Sleep sounds" onBack={() => setTool(null)} />
            <SleepScreen
              track={state.settings.sleepTrack}
              playing={sleepOn && !ring}
              endsAt={sleepEndsAt}
              now={now.getTime()}
              pro={pro}
              onTrack={(id) => {
                // Picking a track also starts it, so one tap is enough.
                setSettings({ sleepTrack: id });
                setSleepOn(true);
              }}
              onPlay={() => setSleepOn(true)}
              onStop={() => setSleepOn(false)}
              onTimer={(minutes) => {
                if (minutes <= 0) {
                  setSleepEndsAt(null);
                  return;
                }
                setSleepEndsAt(Date.now() + minutes * 60_000);
                setSleepOn(true);
              }}
              onBreathDone={handleBreathDone}
              onUpgrade={() => setProOpen(true)}
            />
            </View>
          ) : tool === "school" ? (
            <View style={{ flex: 1 }}>
              <ToolBar title="Timetable" onBack={() => setTool(null)} />
              <TimetableScreen
                entries={state.timetable}
                onSave={saveClass}
                onDelete={deleteClass}
                onToggle={toggleClass}
              />
            </View>
          ) : tab === "explore" ? (
            <ExploreScreen pro={pro} onTool={setTool} onUpgrade={() => setProOpen(true)} />
          ) : tab === "pro" ? (
            <ProScreen
              settings={state.settings}
              account={state.account}
              onEntitlement={(entitlement) => setSettings(withEntitlement(entitlement))}
            />
          ) : tab === "stats" ? (
            <InsightsScreen
              log={state.log}
              alarms={state.alarms}
              focusLog={state.focusLog}
              progress={state.progress}
              accountName={state.account?.name ?? "Guest"}
              account={state.account}
            />
          ) : (
            <SettingsScreen
              settings={state.settings}
              account={state.account}
              counts={{
                alarms: state.alarms.length,
                classes: state.timetable.length,
                wakeUps: state.log.length,
                focuses: state.focusLog.length,
              }}
              onSettings={setSettings}
              onUpgrade={() => setProOpen(true)}
              onSignOut={() => {
                void authService().signOut();
                setAccount(null);
              }}
              onSignIn={() => setLoginOpen(true)}
              onRename={(name) => {
                if (!state.account) return;
                const next = { ...state.account, name };
                setAccount(next);
                if (next.id) {
                  void import("./src/services/auth").then(({ updateDisplayName }) =>
                    updateDisplayName(next.id as string, name),
                  );
                }
              }}
              onDeleteAccount={async () => {
                const result = await deleteAccount();
                if (result.ok) {
                  await authService().signOut();
                  setAccount(null);
                }
                return result;
              }}
              onReset={resetAll}
              onTestRing={simulateRing}
              onAddCustomSound={addCustomSound}
              onRemoveCustomSound={removeCustomSound}
              onFavouriteSound={(soundId) =>
                setSettings({
                  favouriteSounds: state.settings.favouriteSounds.includes(soundId)
                    ? state.settings.favouriteSounds.filter((item) => item !== soundId)
                    : [...state.settings.favouriteSounds, soundId],
                })
              }
              engine={engine}
              onRefreshEngine={refreshEngine}
              onOpenEngineSettings={openEngineSettings}
              onTestNativeAlarm={async () => {
                const base = state.alarms.find((alarm) => alarm.enabled) ?? newAlarm(state.settings);
                const now = new Date();
                const test: Alarm = {
                  ...base,
                  id: `engine-test-${Date.now()}`,
                  label: "Engine test",
                  days: [],
                  hour: now.getHours(),
                  minute: now.getMinutes(),
                  enabled: true,
                };
                const result = await testNativeAlarm(test, state.settings, 30);
                setNotice(
                  result && result.triggerAt > 0
                    ? "Native test alarm set for 30 seconds from now. Lock the screen to test the real path."
                    : "The native engine could not schedule the test. Check the exact alarm access.",
                );
                await refreshEngine();
              }}
              notice={notice}
              onTestNotification={async () => {
                const sent = await sendTestNotification(10);
                setNotice(
                  sent
                    ? "Test reminder sent. It arrives in 10 seconds."
                    : "Allow notifications for ReWakey Alarm in phone settings, then try again.",
                );
              }}
            />
          )}
          </Reveal>
        </View>

        {timerActive ? null : (
          <View
            style={{
              borderTopWidth: StyleSheet.hairlineWidth,
              borderTopColor: theme.colors.border,
              backgroundColor: theme.colors.chrome,
              paddingTop: 8,
              paddingBottom: Math.max(insets.bottom, 10),
              paddingHorizontal: 8,
            }}
          >
            <View style={{ flexDirection: "row", gap: 2 }}>
              {TABS.map((item) => {
                const active = tab === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      setTool(null);
                      setTab(item.id);
                    }}
                    testID={`tab-${item.id}`}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    style={{ flex: 1, alignItems: "center" }}
                  >
                    <View
                      style={{
                        width: "100%",
                        alignItems: "center",
                        gap: 4,
                        paddingVertical: 7,
                        borderRadius: 14,
                        backgroundColor: active ? theme.colors.accentSoft : "transparent",
                      }}
                    >
                      <Ionicons
                        name={active ? item.iconOn : item.icon}
                        size={20}
                        color={active ? theme.colors.accent : theme.colors.chromeMuted}
                      />
                      <Text
                        style={{
                          color: active ? theme.colors.accent : theme.colors.chromeMuted,
                          fontSize: 9.5,
                          letterSpacing: 0.3,
                          fontWeight: active ? "800" : "600",
                        }}
                      >
                        {item.label}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
      </SafeAreaView>

      <TopPopdown
        pro={pro}
        onAction={(target) => {
          if (target === "pro") setProOpen(true);
          else if (target === "rewarded") {
            void claimRewardedProDay(state.settings, (patch) => setSettings(patch)).then((result) =>
              setNotice(result.message),
            );
          }
          else if (target === "referral") setTab("settings");
          else if (target === "mission") setTab("explore");
          else if (target === "insights") setTab("stats");
        }}
      />

      {editing ? (
        <AlarmEditor
          initial={editing}
          others={state.alarms}
          pro={pro}
          onClose={() => setEditing(null)}
          onSave={async (alarm) => {
            const nextAlarms = state.alarms.some((item) => item.id === alarm.id)
              ? state.alarms.map((item) => (item.id === alarm.id ? alarm : item))
              : [...state.alarms, alarm];
            saveAlarm(alarm);
            setEditing(null);
            setTab("alarms");
            if (!alarm.enabled) return;

            let error: string | null = null;
            if (HAS_NATIVE_ENGINE) {
              const report = await syncNativeAlarms(nextAlarms, state.settings);
              if (!report) {
                error = "The Android alarm engine did not answer. Open Alarm & Wake-up > Reliability to check it.";
              } else if (report.scheduled === 0 && report.errors.length > 0) {
                error = report.errors[0];
              } else if (!report.exactAllowed) {
                error =
                  "Exact alarm access is off, so Android may ring a few minutes late. Turn it on in Alarm & Wake-up > Reliability.";
              }
              const status = await engineStatus();
              if (!error && status && status.sdk >= 34 && !status.fullScreenAllowed) {
                error =
                  "Full-screen alarm is off. Android will not open the alarm over the lock screen until you allow it in Alarm & Wake-up > Reliability.";
              }
              await refreshEngine();
            }
            const next = nextOccurrence(alarm, new Date());
            if (error) {
              // A serious scheduling failure stays on screen until it is read.
              setToast({ kind: "error", alarm, next, message: error });
              return;
            }
            // The success notice only shows after the alarm is saved and
            // Android confirmed the schedule.
            setToast({ kind: "success", alarm, next, message: null });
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
        settings={state.settings}
        account={state.account}
        onEntitlement={(entitlement) => setSettings(withEntitlement(entitlement))}
        onClose={() => setProOpen(false)}
      />

      {toast ? (
        <AlarmToast toast={toast} onClose={() => setToast(null)} />
      ) : null}

      {activeCheck ? (
        <WakeCheckOverlay
          key={checkId}
          check={activeCheck}
          haptics={state.settings.haptics}
          native={HAS_NATIVE_ENGINE}
          onAwake={() => {
            stopSound();
            void cancelWakeCheckNotice();
            if (checkId) void cancelNativeWakeCheck(checkId);
            setOpenCheckId(null);
            setChecks((list) => list.filter((check) => check.id !== checkId));
          }}
        />
      ) : null}

    </ThemeContext.Provider>
  );
}

/** A small bar above a tool screen, so Back always returns to Explore. */
function ToolBar({ title, onBack }: { title: string; onBack: () => void }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingHorizontal: 16,
        paddingTop: 6,
        paddingBottom: 8,
      }}
    >
      <Pressable
        onPress={onBack}
        hitSlop={12}
        accessibilityLabel="Back"
        testID="tool-back"
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Ionicons name="chevron-back" size={18} color={theme.colors.text} />
      </Pressable>
      <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: "800" }}>{title}</Text>
    </View>
  );
}

/**
 * Build the ring payload from the alarm Android actually started. The stable
 * mission ids come from the native alarm, so the selected game opens, and an
 * unsupported id is passed through to be reported on the ring screen.
 */
function ringPayloadFromNative(ringing: RingingAlarm, alarm?: Alarm): RingPayload {
  // Raw native ids are passed on, so the ring screen can report an id it
  // cannot run instead of quietly opening a different game.
  const nativeMissions = (ringing.missionIds ?? []) as MissionId[];
  const savedMissions = (alarm?.missions ?? []).filter(isMissionId);
  const missions = nativeMissions.length > 0 ? nativeMissions : savedMissions;
  return {
    id: `native-${ringing.startedAt}`,
    kind: "alarm",
    title: alarmTime({ hour: ringing.hour, minute: ringing.minute } as Alarm),
    label: ringing.label || alarm?.label || "Alarm",
    sound: (ringing.sound || alarm?.sound || "siren") as SoundId,
    missions: missions.length > 0 ? missions : (["math"] as MissionId[]),
    difficulty: alarm?.difficulty ?? 2,
    snoozeMin: ringing.snoozeMin,
    snoozeLimit: ringing.snoozeLimit,
    ramp: ringing.ramp,
    loud: !ringing.ramp,
    wakeCheck: alarm?.wakeCheck ?? false,
    checkDelay: alarm?.checkDelay ?? 3,
    wakeQuote: alarm?.wakeQuote,
    alarmId: ringing.id,
    once: ringing.days.length === 0,
    native: true,
    snoozes: ringing.snoozeCount ?? 0,
    extraLoud: ringing.extraLoud ?? false,
  };
}

/** The alarm as a ring payload. Surprise missions are added by the caller. */
function toRing(alarm: Alarm): RingPayload {
  return {
    id: id(),
    kind: "alarm",
    title: alarmTime(alarm),
    label: alarm.label || "Alarm",
    sound: alarm.sound,
    missions: alarm.missions,
    difficulty: alarm.difficulty,
    missionTargets: alarm.missionTargets,
    snoozeMin: alarm.snoozeMin,
    snoozeLimit: alarm.snoozeLimit,
    ramp: alarm.ramp,
    loud: alarm.loud,
    wakeCheck: alarm.wakeCheck,
    checkDelay: alarm.checkDelay,
    wakeQuote: alarm.wakeQuote,
    alarmId: alarm.id,
    once: alarm.days.length === 0,
    snoozes: 0,
    extraLoud: alarm.loud,
  };
}

function timerRemaining(timer: TimerState): number {
  return timer.endsAt !== null
    ? Math.max(0, timer.endsAt - Date.now())
    : (timer.pausedLeft ?? 0);
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Log the full stack so logcat captures it on a crash.
    console.error("ReWakey render crash:", error, info.componentStack);
  }
  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#170F22" }}>
          <Text style={{ color: "#F5EFE6", fontSize: 18, fontWeight: "700", marginBottom: 12 }}>
            ReWakey hit an error
          </Text>
          <Text style={{ color: "#F5EFE6", fontSize: 13 }} selectable>
            {String(this.state.error?.stack ?? this.state.error?.message)}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <StoreProvider>
          <Shell />
        </StoreProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
