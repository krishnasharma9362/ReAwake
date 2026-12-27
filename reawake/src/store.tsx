import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { newAlarm } from "./lib/time";
import { newPreset } from "./lib/sounds";
import { isMissionId } from "./missions/catalog";
import { DEFAULT_SETTINGS, defaultSettings } from "./lib/settings";
import type {
  Account,
  Alarm,
  AppSettings,
  Check,
  ClassEntry,
  FocusSession,
  Progress,
  RingPayload,
  SnoozeEntry,
  SoundId,
  TimerState,
  TimerThemeId,
  WakeLog,
} from "./types";

const STORAGE_KEY = "rewakey.v1";

interface State {
  alarms: Alarm[];
  settings: AppSettings;
  timer: TimerState;
  snoozes: SnoozeEntry[];
  checks: Check[];
  timetable: ClassEntry[];
  log: WakeLog[];
  focusLog: FocusSession[];
  progress: Progress;
  account: Account | null;
  guest: boolean;
  acceptedTerms: boolean;
  onboarded: boolean;
}

interface StoreApi extends State {
  ready: boolean;
  setAlarms: (value: State["alarms"] | ((list: State["alarms"]) => State["alarms"])) => void;
  setSettings: (value: Partial<AppSettings>) => void;
  setTimer: (value: TimerState | ((current: TimerState) => TimerState)) => void;
  setSnoozes: (value: State["snoozes"] | ((list: State["snoozes"]) => State["snoozes"])) => void;
  setChecks: (value: State["checks"] | ((list: State["checks"]) => State["checks"])) => void;
  saveAlarm: (alarm: Alarm) => void;
  deleteAlarm: (id: string) => void;
  toggleAlarm: (id: string) => void;
  saveClass: (entry: ClassEntry) => void;
  deleteClass: (id: string) => void;
  toggleClass: (id: string) => void;
  setTheme: (theme: AppSettings["theme"]) => void;
  addCustomSound: (sound: { id: string; name: string; uri: string }) => void;
  removeCustomSound: (id: string) => void;
  addWakeLog: (missions: any, meta?: { snoozes?: number; missionSeconds?: number }) => void;
  addFocus: (minutes: number) => void;
  setAccount: (account: Account | null) => void;
  setGuest: (value: boolean) => void;
  setAcceptedTerms: (value: boolean) => void;
  finishOnboarding: () => void;
  startMorningLaunch: () => void;
  recordQuest: (questId: string) => void;
  recordBreath: () => void;
  resetAll: () => void;
}

const StoreContext = createContext<StoreApi | null>(null);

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

function migrateSettings(settings: any): AppSettings {
  const base = defaultSettings();
  const merged = { ...base, ...settings };
  // Migrate old sound ids to the new list.
  if (settings?.sound && typeof settings.sound === "string") {
    merged.focusMusic = settings.sound;
  }
  // Keep custom sounds as an array.
  if (!Array.isArray(merged.customSounds)) merged.customSounds = [];
  return merged;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>({
    alarms: [],
    settings: defaultSettings(),
    timer: EMPTY_TIMER,
    snoozes: [],
    checks: [],
    timetable: [],
    log: [],
    focusLog: [],
    progress: { level: 1, xp: 0, streak: 0, lastWake: null, bestStreak: 0 },
    account: null,
    guest: true,
    acceptedTerms: false,
    onboarded: false,
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!live) return;
        if (!raw) {
          setReady(true);
          return;
        }
        const saved = JSON.parse(raw) as Partial<State>;
        setState((current) => {
          const next: State = {
            ...current,
            ...saved,
            settings: migrateSettings(saved.settings ?? current.settings),
          };
          // An account is required. Old guest saves are treated as signed out,
          // so they go back to sign-in instead of continuing as a guest.
          if (saved.guest || !saved.account) {
            next.account = null;
            next.guest = true;
          }
          return next;
        });
        setReady(true);
      })
      .catch(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const handle = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
    }, 250);
    return () => clearTimeout(handle);
  }, [ready, state]);

  const setAlarms = useCallback((value: any) => {
    setState((current) => ({
      ...current,
      alarms: typeof value === "function" ? value(current.alarms) : value,
    }));
  }, []);

  const setSettings = useCallback((value: Partial<AppSettings>) => {
    setState((current) => ({
      ...current,
      settings: { ...current.settings, ...value },
    }));
  }, []);

  const setTimer = useCallback((value: any) => {
    setState((current) => ({
      ...current,
      timer: typeof value === "function" ? value(current.timer) : value,
    }));
  }, []);

  const setSnoozes = useCallback((value: any) => {
    setState((current) => ({
      ...current,
      snoozes: typeof value === "function" ? value(current.snoozes) : value,
    }));
  }, []);

  const setChecks = useCallback((value: any) => {
    setState((current) => ({
      ...current,
      checks: typeof value === "function" ? value(current.checks) : value,
    }));
  }, []);

  const saveAlarm = useCallback((alarm: Alarm) => {
    setState((current) => {
      const exists = current.alarms.some((item) => item.id === alarm.id);
      return {
        ...current,
        alarms: exists
          ? current.alarms.map((item) => (item.id === alarm.id ? alarm : item))
          : [...current.alarms, alarm],
      };
    });
  }, []);

  const deleteAlarm = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      alarms: current.alarms.filter((alarm) => alarm.id !== id),
    }));
  }, []);

  const toggleAlarm = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      alarms: current.alarms.map((alarm) =>
        alarm.id === id ? { ...alarm, enabled: !alarm.enabled } : alarm,
      ),
    }));
  }, []);

  const saveClass = useCallback((entry: ClassEntry) => {
    setState((current) => {
      const exists = current.timetable.some((item) => item.id === entry.id);
      return {
        ...current,
        timetable: exists
          ? current.timetable.map((item) => (item.id === entry.id ? entry : item))
          : [...current.timetable, entry],
      };
    });
  }, []);

  const deleteClass = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      timetable: current.timetable.filter((entry) => entry.id !== id),
    }));
  }, []);

  const toggleClass = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      timetable: current.timetable.map((entry) =>
        entry.id === id ? { ...entry, enabled: !entry.enabled } : entry,
      ),
    }));
  }, []);

  const setTheme = useCallback((theme: AppSettings["theme"]) => {
    setState((current) => ({
      ...current,
      settings: { ...current.settings, theme },
    }));
  }, []);

  const addCustomSound = useCallback((sound: { id: string; name: string; uri: string }) => {
    setState((current) => ({
      ...current,
      settings: { ...current.settings, customSounds: [...current.settings.customSounds, sound] },
    }));
  }, []);

  const removeCustomSound = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        customSounds: current.settings.customSounds.filter((sound) => sound.id !== id),
      },
    }));
  }, []);

  const addWakeLog = useCallback(
    (missions: any, meta?: { snoozes?: number; missionSeconds?: number }) => {
      setState((current) => {
        const today = new Date().toISOString().slice(0, 10);
        const lastWake = current.progress.lastWake;
        const streak =
          lastWake === today
            ? current.progress.streak
            : lastWake === new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
              ? current.progress.streak + 1
              : 1;
        return {
          ...current,
          log: [
            ...current.log,
            {
              id: `wake-${Date.now()}`,
              at: Date.now(),
              missions,
              snoozes: meta?.snoozes ?? 0,
              missionSeconds: meta?.missionSeconds,
            },
          ],
          progress: {
            ...current.progress,
            streak,
            lastWake: today,
            bestStreak: Math.max(current.progress.bestStreak, streak),
          },
        };
      });
    },
    [],
  );

  const addFocus = useCallback((minutes: number) => {
    setState((current) => ({
      ...current,
      focusLog: [
        ...current.focusLog,
        { id: `focus-${Date.now()}`, at: Date.now(), minutes },
      ],
    }));
  }, []);

  const setAccount = useCallback((account: Account | null) => {
    setState((current) => ({ ...current, account }));
  }, []);

  const setGuest = useCallback((value: boolean) => {
    setState((current) => ({ ...current, guest: value }));
  }, []);

  const setAcceptedTerms = useCallback((value: boolean) => {
    setState((current) => ({ ...current, acceptedTerms: value }));
  }, []);

  const finishOnboarding = useCallback(() => {
    setState((current) => ({ ...current, onboarded: true }));
  }, []);

  const startMorningLaunch = useCallback(() => {
    setState((current) => ({
      ...current,
      progress: { ...current.progress, morningLaunches: (current.progress.morningLaunches ?? 0) + 1 },
    }));
  }, []);

  const recordQuest = useCallback((questId: string) => {
    setState((current) => ({
      ...current,
      progress: {
        ...current.progress,
        completedQuests: [...(current.progress.completedQuests ?? []), questId],
      },
    }));
  }, []);

  const recordBreath = useCallback(() => {
    setState((current) => ({
      ...current,
      progress: { ...current.progress, breaths: (current.progress.breaths ?? 0) + 1 },
    }));
  }, []);

  const resetAll = useCallback(() => {
    setState({
      alarms: [],
      settings: defaultSettings(),
      timer: EMPTY_TIMER,
      snoozes: [],
      checks: [],
      timetable: [],
      log: [],
      focusLog: [],
      progress: { level: 1, xp: 0, streak: 0, lastWake: null, bestStreak: 0 },
      account: null,
      guest: true,
      acceptedTerms: false,
      onboarded: false,
    });
    void AsyncStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo<StoreApi>(
    () => ({
      ...state,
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
      setGuest,
      setAcceptedTerms,
      finishOnboarding,
      startMorningLaunch,
      recordQuest,
      recordBreath,
      resetAll,
    }),
    [state, ready],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreApi {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside StoreProvider");
  return value;
}
