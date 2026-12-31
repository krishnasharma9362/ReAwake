import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  Account,
  Alarm,
  AppState,
  ClassEntry,
  CustomSoundEntry,
  FocusEntry,
  MissionId,
  Progress,
  Settings,
  ThemeId,
  WakeLog,
} from "./types";
import { dateKey, id } from "./lib/time";
import { isAlarmLocked } from "./lib/alarmLock";
import { normalizeEntitlement } from "./lib/entitlements";
import {
  DAILY_QUESTS,
  XP_BADGE,
  XP_FOCUS_PER_MINUTE,
  earnedBadges,
  questById,
  questsStale,
  wakeXp,
} from "./lib/gamification";

const KEY = "restuder.state.v4";
const OLD_KEYS = ["restuder.state.v3", "restuder.state.v2", "restuder.state.v1"];

const SAMPLE: Alarm = {
  id: "sample-morning",
  hour: 7,
  minute: 0,
  label: "Morning run",
  days: [1, 2, 3, 4, 5],
  enabled: false,
  sound: "dawn",
  missions: ["math"],
  difficulty: 2,
  snoozeMin: 0,
  snoozeLimit: 0,
  ramp: true,
  loud: false,
  wakeCheck: false,
  checkDelay: 3,
  lockEnabled: false,
  lockMinutes: 10,
};

const SAMPLE_CLASS: ClassEntry = {
  id: "sample-class",
  subject: "Maths",
  room: "B12",
  day: 1,
  hour: 9,
  minute: 0,
  remindBefore: 15,
  enabled: false,
};

const INITIAL: AppState = {
  alarms: [SAMPLE],
  settings: {
    theme: "dark",
    themeVariant: "dark",
    themeFollowSystem: false,
    appLogo: "black",
    timerTheme: "ink",
    pro: false,
    entitlement: { source: "free" },
    haptics: true,
    customSounds: [],
    focusMusic: "deepFocus",
    sleepTrack: "rain",
    sleepTimerMin: 30,
    pomodoroFocusMin: 25,
    pomodoroShortBreakMin: 5,
    pomodoroLongBreakMin: 15,
    pomodoroLongBreakAfter: 4,
    pomodoroAutoStartBreaks: true,
    pomodoroAutoStartFocus: true,
    pomodoroChime: true,
    pomodoroVibrate: true,
    surpriseMissions: false,
    defaultSound: "dawn",
    defaultMission: "math",
    defaultDifficulty: 2,
    defaultSnoozeMin: 0,
    defaultSnoozeLimit: 0,
    ringFullScreen: true,
    ringDurationMin: 10,
    extremeWake: true,
    wakeStartVolume: 0.18,
    wakeRampSeconds: 45,
    wakeMaxVolume: 1,
    boostSystemVolume: false,
    favouriteSounds: [],
    notifyUpcoming: true,
    notifyBedtime: false,
    bedtimeHour: 22,
    bedtimeMinute: 30,
    notifyFocus: true,
    notifyTimetable: true,
    notifyTone: "dawn",
    setupDone: false,
    notifyOffers: false,
    emailOptIn: false,
    alarmBackground: "default",
  },
  timetable: [SAMPLE_CLASS],
  timer: {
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
  },
  snoozes: [],
  checks: [],
  log: [],
  focusLog: [],
  account: null,
  guest: false,
  acceptedTerms: false,
  onboarded: false,
  progress: {
    xp: 0,
    questDate: "",
    quests: {},
    claimed: [],
    badges: [],
    questsDone: 0,
    launches: 0,
    breaths: 0,
  },
};

/** Read an old or new progress block without losing what is already saved. */
function mergeProgress(raw: Partial<Progress> | undefined): Progress {
  const base = INITIAL.progress;
  if (!raw) return base;
  return {
    xp: Number.isFinite(raw.xp) ? Math.max(0, Math.floor(raw.xp as number)) : 0,
    questDate: typeof raw.questDate === "string" ? raw.questDate : "",
    quests:
      raw.quests && typeof raw.quests === "object" ? { ...raw.quests } : {},
    claimed: Array.isArray(raw.claimed) ? raw.claimed.filter((item) => typeof item === "string") : [],
    badges: Array.isArray(raw.badges) ? raw.badges.filter((item) => typeof item === "string") : [],
    questsDone: Number.isFinite(raw.questsDone) ? Math.max(0, Math.floor(raw.questsDone as number)) : 0,
    launches: Number.isFinite(raw.launches) ? Math.max(0, Math.floor(raw.launches as number)) : 0,
    breaths: Number.isFinite(raw.breaths) ? Math.max(0, Math.floor(raw.breaths as number)) : 0,
  };
}

function mergeState(raw: string | null): AppState {
  if (!raw) return INITIAL;
  try {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const settings = { ...INITIAL.settings, ...(parsed.settings ?? {}) };
    if (!Array.isArray(settings.favouriteSounds)) settings.favouriteSounds = [];
    if (!Array.isArray(settings.customSounds)) settings.customSounds = [];
    // One entitlement decides every Pro gate. An old `pro` boolean becomes a
    // legacy test unlock, never a purchase, and a bad value becomes free.
    settings.entitlement = normalizeEntitlement(settings.entitlement);
    // A local pro flag is never trusted. The server entitlement decides Pro.
    settings.pro = settings.entitlement.source !== "free" && settings.entitlement.source !== "test";
    for (const key of [
      "pomodoroFocusMin",
      "pomodoroShortBreakMin",
      "pomodoroLongBreakMin",
      "pomodoroLongBreakAfter",
    ] as const) {
      if (!Number.isFinite(settings[key])) settings[key] = INITIAL.settings[key];
    }
    for (const key of [
      "pomodoroAutoStartBreaks",
      "pomodoroAutoStartFocus",
      "pomodoroChime",
      "pomodoroVibrate",
    ] as const) {
      if (typeof settings[key] !== "boolean") settings[key] = INITIAL.settings[key];
    }
    // The old alarm-stream choice is gone. Every alarm now rings on the media
    // stream only, so a saved value has no effect and is dropped.
    delete (settings as Partial<Settings> & { alarmAudioMode?: string }).alarmAudioMode;
    // The old "daylight" theme is gone. Old ids map to the closest new one.
    const LEGACY_THEMES: Record<string, ThemeId> = {
      midnight: "dark",
      ivory: "light",
      ember: "ember",
      aurora: "aurora",
    };
    if (!["light", "dark", "ember", "aurora", "lagoon"].includes(settings.theme)) {
      settings.theme = LEGACY_THEMES[String(settings.theme)] ?? "dark";
    }
    if (!["light", "dark", "mixed"].includes(settings.themeVariant)) {
      settings.themeVariant = settings.theme === "light" ? "light" : "dark";
    }
    if (typeof settings.themeFollowSystem !== "boolean") settings.themeFollowSystem = false;
    if (typeof settings.notifyOffers !== "boolean") settings.notifyOffers = false;
    if (typeof settings.emailOptIn !== "boolean") settings.emailOptIn = false;
    if (settings.appLogo !== "white") settings.appLogo = "black";
    if (
      settings.timerTheme !== "ink" &&
      settings.timerTheme !== "aurora" &&
      settings.timerTheme !== "sunset" &&
      settings.timerTheme !== "mint" &&
      settings.timerTheme !== "mono" &&
      settings.timerTheme !== "linen"
    ) {
      settings.timerTheme = "ink";
    }
    return {
      alarms: Array.isArray(parsed.alarms)
        ? parsed.alarms.map((alarm) => ({ ...SAMPLE, ...alarm }))
        : INITIAL.alarms,
      settings,
      timetable: Array.isArray(parsed.timetable) ? parsed.timetable : INITIAL.timetable,
      timer: { ...INITIAL.timer, ...(parsed.timer ?? {}) },
      // Old saves have no break fields. The duration is worked out from the
      // method when it is missing, so a running timer still resumes.
      snoozes: parsed.snoozes ?? [],
      checks: parsed.checks ?? [],
      log: parsed.log ?? [],
      focusLog: Array.isArray(parsed.focusLog) ? parsed.focusLog : [],
      account: parsed.account ?? null,
      guest: parsed.guest ?? false,
      acceptedTerms: parsed.acceptedTerms ?? false,
      onboarded: parsed.onboarded ?? false,
      progress: mergeProgress(parsed.progress),
    };
  } catch {
    return INITIAL;
  }
}

interface StoreValue {
  state: AppState;
  ready: boolean;
  setAlarms: (update: (alarms: Alarm[]) => Alarm[]) => void;
  saveAlarm: (alarm: Alarm) => void;
  deleteAlarm: (alarmId: string) => void;
  toggleAlarm: (alarmId: string) => void;
  saveClass: (entry: ClassEntry) => void;
  deleteClass: (entryId: string) => void;
  toggleClass: (entryId: string) => void;
  setSettings: (update: Partial<Settings>) => void;
  setTheme: (theme: ThemeId) => void;
  addCustomSound: (sound: CustomSoundEntry) => void;
  removeCustomSound: (soundId: string) => void;
  setTimer: (update: AppState["timer"] | ((timer: AppState["timer"]) => AppState["timer"])) => void;
  setSnoozes: (update: (snoozes: AppState["snoozes"]) => AppState["snoozes"]) => void;
  setChecks: (update: (checks: AppState["checks"]) => AppState["checks"]) => void;
  addWakeLog: (missions: MissionId[], details?: { snoozes?: number; missionSeconds?: number }) => void;
  /** Save a finished focus block for the leaderboard. */
  addFocus: (minutes: number) => void;
  /** Sign in or sign out. Signing out keeps the alarms on this phone. */
  setAccount: (account: Account | null) => void;
  /** Continue without an account. Alarms never need one. */
  setGuest: (guest: boolean) => void;
  /** Tick or untick the terms box. */
  setAcceptedTerms: (value: boolean) => void;
  /** Finish the first-run walkthrough. */
  finishOnboarding: () => void;
  /** Add XP for a finished action. */
  awardXp: (amount: number) => void;
  /** Add progress to a daily quest. The quest pays its XP once. */
  recordQuest: (questId: string, amount?: number) => void;
  /** Start a 25-minute Morning Launch session and count it. */
  startMorningLaunch: () => void;
  /** Count one finished breathing session. */
  recordBreath: () => void;
  /** Erase every saved value on this phone and start fresh. */
  resetAll: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(INITIAL);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.multiGet([KEY, ...OLD_KEYS])
      .then((pairs) => {
        if (!active) return;
        const saved = pairs.find(([, value]) => value)?.[1] ?? null;
        setState(mergeState(saved));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!active) return;
        loaded.current = true;
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => undefined);
  }, [state]);

  // A badge is saved as soon as the state earns it. The saved list stops a
  // second payment, so this effect is safe to run on every change.
  useEffect(() => {
    if (!ready) return;
    const missing = earnedBadges(state).filter(
      (badge) => !state.progress.badges.includes(badge),
    );
    if (missing.length === 0) return;
    setState((current) => ({
      ...current,
      progress: {
        ...current.progress,
        badges: [...current.progress.badges, ...missing],
        xp: current.progress.xp + missing.length * XP_BADGE,
      },
    }));
  }, [ready, state]);

  const setAlarms = useCallback((update: (alarms: Alarm[]) => Alarm[]) => {
    setState((current) => ({ ...current, alarms: update(current.alarms) }));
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

  const deleteAlarm = useCallback((alarmId: string) => {
    setState((current) => ({
      ...current,
      alarms: current.alarms.filter((item) => item.id !== alarmId),
    }));
  }, []);

  const toggleAlarm = useCallback((alarmId: string) => {
    setState((current) => ({
      ...current,
      alarms: current.alarms.map((item) => {
        if (item.id !== alarmId) return item;
        // A locked alarm cannot be turned off inside the app before it rings.
        if (item.enabled && isAlarmLocked(item)) return item;
        return {
          ...item,
          enabled: !item.enabled,
          lastFired: item.enabled ? item.lastFired : undefined,
        };
      }),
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

  const deleteClass = useCallback((entryId: string) => {
    setState((current) => ({
      ...current,
      timetable: current.timetable.filter((item) => item.id !== entryId),
    }));
  }, []);

  const toggleClass = useCallback((entryId: string) => {
    setState((current) => ({
      ...current,
      timetable: current.timetable.map((item) =>
        item.id === entryId ? { ...item, enabled: !item.enabled } : item,
      ),
    }));
  }, []);

  const setSettings = useCallback((update: Partial<Settings>) => {
    setState((current) => ({ ...current, settings: { ...current.settings, ...update } }));
  }, []);

  const setTheme = useCallback((theme: ThemeId) => {
    setState((current) => ({ ...current, settings: { ...current.settings, theme } }));
  }, []);

  const addCustomSound = useCallback((sound: CustomSoundEntry) => {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        customSounds: [
          ...current.settings.customSounds.filter((item) => item.id !== sound.id),
          sound,
        ],
      },
    }));
  }, []);

  const removeCustomSound = useCallback((soundId: string) => {
    setState((current) => ({
      ...current,
      settings: {
        ...current.settings,
        customSounds: current.settings.customSounds.filter((item) => item.id !== soundId),
      },
    }));
  }, []);

  const setTimer = useCallback(
    (update: AppState["timer"] | ((timer: AppState["timer"]) => AppState["timer"])) => {
      setState((current) => ({
        ...current,
        timer: typeof update === "function" ? update(current.timer) : update,
      }));
    },
    [],
  );

  const setSnoozes = useCallback(
    (update: (snoozes: AppState["snoozes"]) => AppState["snoozes"]) => {
      setState((current) => ({ ...current, snoozes: update(current.snoozes) }));
    },
    [],
  );

  const setChecks = useCallback(
    (update: (checks: AppState["checks"]) => AppState["checks"]) => {
      setState((current) => ({ ...current, checks: update(current.checks) }));
    },
    [],
  );

  /** One quest step. A new day resets the board before it counts. */
  const bumpQuest = (
    progress: Progress,
    questId: string,
    amount: number,
  ): Progress => {
    const quest = questById(questId);
    if (!quest) return progress;
    const today = dateKey(new Date());
    const fresh = questsStale(progress) || progress.questDate === "";
    const base: Progress = fresh
      ? { ...progress, questDate: today, quests: {}, claimed: [] }
      : progress;
    const before = base.quests[questId] ?? 0;
    const after = before + amount;
    const paid = base.claimed.includes(questId);
    const paysNow = !paid && after >= quest.target;
    return {
      ...base,
      quests: { ...base.quests, [questId]: after },
      claimed: paysNow ? [...base.claimed, questId] : base.claimed,
      questsDone: paysNow ? base.questsDone + 1 : base.questsDone,
      xp: paysNow ? base.xp + quest.xp : base.xp,
    };
  };

  const recordQuest = useCallback((questId: string, amount = 1) => {
    if (!questById(questId)) return;
    setState((current) => ({
      ...current,
      progress: bumpQuest(current.progress, questId, Math.max(0, amount)),
    }));
  }, []);

  const awardXp = useCallback((amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    setState((current) => ({
      ...current,
      progress: { ...current.progress, xp: current.progress.xp + Math.round(amount) },
    }));
  }, []);

  const addWakeLog = useCallback(
    (missions: MissionId[], details?: { snoozes?: number; missionSeconds?: number }) => {
    const entry: WakeLog = {
      date: dateKey(new Date()),
      at: Date.now(),
      missions,
      snoozes: Math.max(0, Math.round(details?.snoozes ?? 0)),
      missionSeconds:
        details?.missionSeconds === undefined
          ? undefined
          : Math.max(0, Math.round(details.missionSeconds)),
    };
    setState((current) => {
      const progress = bumpQuest(current.progress, "wake", 1);
      return {
        ...current,
        log: [entry, ...current.log.filter((item) => item.date !== entry.date)].slice(0, 90),
        progress: { ...progress, xp: progress.xp + wakeXp(entry) },
      };
    });
    },
    [],
  );

  const addFocus = useCallback((minutes: number) => {
    if (minutes <= 0) return;
    const entry: FocusEntry = { at: Date.now(), minutes: Math.round(minutes) };
    setState((current) => {
      const progress = bumpQuest(current.progress, "focus", entry.minutes);
      return {
        ...current,
        focusLog: [entry, ...current.focusLog].slice(0, 400),
        progress: {
          ...progress,
          xp: progress.xp + Math.max(1, Math.round(entry.minutes * XP_FOCUS_PER_MINUTE)),
        },
      };
    });
  }, []);

  const startMorningLaunch = useCallback(() => {
    setState((current) => {
      const progress = bumpQuest(current.progress, "launch", 1);
      return {
        ...current,
        timer: {
          total: 25 * 60_000,
          endsAt: Date.now() + 25 * 60_000,
          pausedLeft: null,
          method: "classic",
          phase: "focus",
          round: 1,
          theme: current.timer.theme,
          breakKind: null,
          focusLeft: null,
          cycles: 0,
          sinceLongBreak: 0,
          sessionId: id(),
          startedAt: Date.now(),
        },
        progress: { ...progress, launches: progress.launches + 1 },
      };
    });
  }, []);

  const recordBreath = useCallback(() => {
    setState((current) => {
      const progress = bumpQuest(current.progress, "breath", 1);
      return {
        ...current,
        progress: { ...progress, breaths: progress.breaths + 1 },
      };
    });
  }, []);

  const resetAll = useCallback(() => {
    AsyncStorage.multiRemove([KEY, ...OLD_KEYS])
      .catch(() => undefined)
      .finally(() => setState(INITIAL));
  }, []);

  const setAccount = useCallback((account: Account | null) => {
    setState((current) => ({ ...current, account }));
  }, []);

  const setGuest = useCallback((guest: boolean) => {
    setState((current) => ({ ...current, guest }));
  }, []);

  const setAcceptedTerms = useCallback((acceptedTerms: boolean) => {
    setState((current) => ({ ...current, acceptedTerms }));
  }, []);

  const finishOnboarding = useCallback(() => {
    setState((current) => ({ ...current, onboarded: true }));
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      state,
      ready,
      setAlarms,
      saveAlarm,
      deleteAlarm,
      toggleAlarm,
      saveClass,
      deleteClass,
      toggleClass,
      setSettings,
      setTheme,
      addCustomSound,
      removeCustomSound,
      setTimer,
      setSnoozes,
      setChecks,
      addWakeLog,
      addFocus,
      setAccount,
      setGuest,
      setAcceptedTerms,
      finishOnboarding,
      awardXp,
      recordQuest,
      startMorningLaunch,
      recordBreath,
      resetAll,
    }),
    [
      state,
      ready,
      setAlarms,
      saveAlarm,
      deleteAlarm,
      toggleAlarm,
      saveClass,
      deleteClass,
      toggleClass,
      setSettings,
      setTheme,
      addCustomSound,
      removeCustomSound,
      setTimer,
      setSnoozes,
      setChecks,
      addWakeLog,
      addFocus,
      setAccount,
      setGuest,
      setAcceptedTerms,
      finishOnboarding,
      awardXp,
      recordQuest,
      startMorningLaunch,
      recordBreath,
      resetAll,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore must be used inside StoreProvider");
  return value;
}

/** A new alarm uses the defaults from Settings, so few taps are needed. */
export function newAlarm(settings?: Settings): Alarm {
  const now = new Date();
  // Add five minutes through Date, so 23:57 becomes 00:02 tomorrow.
  // Adding to the minute alone wrapped the minute and kept the old hour.
  const later = new Date(now.getTime() + 5 * 60_000);
  const base = settings ?? INITIAL.settings;
  return {
    id: id(),
    hour: later.getHours(),
    minute: later.getMinutes(),
    label: "",
    days: [1, 2, 3, 4, 5],
    enabled: true,
    sound: base.defaultSound,
    missions: [base.defaultMission],
    difficulty: base.defaultDifficulty,
    snoozeMin: base.defaultSnoozeMin,
    snoozeLimit: base.defaultSnoozeLimit,
    ramp: true,
    loud: false,
    // Wake-up Check is a Pro feature, so a new alarm never starts with it.
    wakeCheck: false,
    checkDelay: 3,
    lockEnabled: false,
    lockMinutes: 10,
  };
}

export function newClass(): ClassEntry {
  const now = new Date();
  return {
    id: id(),
    subject: "",
    room: "",
    day: now.getDay(),
    hour: Math.min(23, now.getHours() + 1),
    minute: 0,
    remindBefore: 15,
    enabled: true,
  };
}
