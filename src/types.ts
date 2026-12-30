/** Five app themes. Two are free, three need Pro. */
export type ThemeId = "light" | "dark" | "ember" | "aurora" | "lagoon";

/** Every theme has a light, dark and mixed look. Mixed is the combination. */
export type ThemeVariant = "light" | "dark" | "mixed";

/** Which master logo the app shows. Pro can pick white. */
export type AppLogo = "black" | "white";

/** Which Android volume stream and audio attributes an alarm uses. */

export type TimerMethodId = "classic" | "pomodoro" | "fiftytwo" | "ultradian" | "study" | "deep";
export type TimerPhase = "focus" | "rest";
export type TimerThemeId = "ink" | "aurora" | "sunset" | "mint" | "mono" | "linen";

/** A bundled sound id, or custom:<id> for a file the user added. */
export type SoundId = string;

export type MissionId =
  | "math"
  | "memoryGrid"
  | "shake"
  | "tapFrenzy"
  | "typing"
  | "patternRecall"
  | "reaction"
  | "scramble"
  | "emojiPairs"
  | "colorTrap"
  | "numberOrder"
  | "oddOneOut"
  | "digitMemory"
  | "spellIt"
  | "cardPairs"
  | "walk"
  | "scream"
  | "aiPushups"
  | "aiSquats"
  | "aiJumpingJacks"
  | "aiPlank"
  | "aiHunt"
  | "aiTongueTwister";

export type Difficulty = 1 | 2 | 3;

export interface Alarm {
  id: string;
  hour: number;
  minute: number;
  label: string;
  /** 0 = Sunday. Empty = one time only. */
  days: number[];
  enabled: boolean;
  sound: SoundId;
  missions: MissionId[];
  difficulty: Difficulty;
  missionTargets?: Partial<Record<MissionId, number>>;
  snoozeMin: number;
  /** 0 turns snooze off. */
  snoozeLimit: number;
  ramp: boolean;
  /** Keeps the alarm at full volume and skips the quiet ramp. */
  loud: boolean;
  wakeCheck: boolean;
  /** Minutes after dismissal before the check starts. */
  checkDelay: number;
  /** Id of the quote the user must type at the wake-up check. */
  wakeQuote?: string;
  /** Minutes before the alarm when it becomes locked. 0 = off. */
  lockEnabled?: boolean;
  lockMinutes?: number;
  lastFired?: string;
}

export interface CustomSoundEntry {
  id: SoundId;
  name: string;
  uri: string;
}

/** Where a Pro unlock came from. One central value decides every Pro gate. */
export type EntitlementSource = "free" | "test" | "promo" | "purchase" | "rewarded";

export interface Entitlement {
  source: EntitlementSource;
  /** When Pro stops. Missing means no known end. */
  expiresAt?: number;
  /** Short text for the Pro page, for example "Test promotional code". */
  label?: string;
  /** The code that was used, for a promotional unlock. */
  code?: string;
  /** Plan id for a verified store purchase. */
  planId?: string;
  /** When the entitlement started. */
  at?: number;
}

export interface Settings {
  theme: ThemeId;
  /** Light, dark or mixed look inside the chosen theme. */
  themeVariant: ThemeVariant;
  /** Follow the phone day/night setting for the two free themes. */
  themeFollowSystem: boolean;
  /** Launcher icon and in-app mark. Free is always black. */
  appLogo: AppLogo;
  /** Theme used by the full-screen running timer. */
  timerTheme: TimerThemeId;
  /** Old Pro flag. Kept so an old save still loads; `entitlement` is the truth. */
  pro: boolean;
  /** The one Pro entitlement every gate reads. */
  entitlement: Entitlement;
  haptics: boolean;
  customSounds: CustomSoundEntry[];
  /** Calm track that plays under a focus timer. */
  focusMusic: SoundId;
  /** Soundscape that plays in the Sleep section. */
  sleepTrack: SoundId;
  /** Minutes for the sleep timer. 0 = the timer is off. */
  sleepTimerMin: number;
  /* --------------------------- Pomodoro timer --------------------------- */
  /** Focus length used by the Pomodoro method, in minutes. */
  pomodoroFocusMin: number;
  /** Short break length, in minutes. */
  pomodoroShortBreakMin: number;
  /** Long break length, in minutes. */
  pomodoroLongBreakMin: number;
  /** Focus sessions before a long break. */
  pomodoroLongBreakAfter: number;
  /** Start a break as soon as a focus block ends. */
  pomodoroAutoStartBreaks: boolean;
  /** Start the next focus block as soon as a break ends. */
  pomodoroAutoStartFocus: boolean;
  /** Play the chime and the phone notice at a phase change. */
  pomodoroChime: boolean;
  /** Short vibration at a phase change. */
  pomodoroVibrate: boolean;
  /** Pick a random mission each time an alarm rings. */
  surpriseMissions: boolean;
  /** Sound a new alarm starts with. */
  defaultSound: SoundId;
  /** Mission a new alarm starts with. */
  defaultMission: MissionId;
  /** Difficulty a new alarm starts with. */
  defaultDifficulty: Difficulty;
  /** Snooze minutes a new alarm starts with. 0 = snooze off. */
  defaultSnoozeMin: number;
  /** Snoozes a new alarm allows. */
  defaultSnoozeLimit: number;
  /* --------------------------- Alarm engine ---------------------------- */
  /** Show the alarm over the lock screen and wake the screen. */
  ringFullScreen: boolean;
  /** Minutes the alarm rings before it stops itself. */
  ringDurationMin: number;
  /** Start quiet and become louder. */
  extremeWake: boolean;
  /** Where the volume ramp starts, from 0 to 1. */
  wakeStartVolume: number;
  /** Seconds from the start volume to the maximum. */
  wakeRampSeconds: number;
  /** Highest app playback gain, from 0.3 to 1. */
  wakeMaxVolume: number;
  /** Raise the phone media volume while an alarm rings, then put it back. */
  boostSystemVolume: boolean;
  /** Sounds the user marked with a star. */
  favouriteSounds: SoundId[];
  /* --------------------------- Notifications ---------------------------- */
  /** A reminder some time before the next alarm. */
  notifyUpcoming: boolean;
  /** A bedtime notice at a set time. */
  notifyBedtime: boolean;
  bedtimeHour: number;
  bedtimeMinute: number;
  notifyFocus: boolean;
  notifyTimetable: boolean;
  /** Bundled sound for reminder notices. Never the alarm sound. */
  notifyTone: SoundId;
  /** The guided permission setup is finished. */
  setupDone: boolean;
  /** Optional offers and update notices. Never alarm alerts. */
  notifyOffers: boolean;
  /** The user asked for Pro discounts and mission news by email. */
  emailOptIn: boolean;
  /** When the email opt-in was given. */
  emailOptInAt?: number;
  /** User-enabled uninstall protection preference. The OS device-admin step is separate. */
  uninstallProtectionEnabled?: boolean;
  /** User-enabled anti-sleep-bypass preference. */
  antiSleepBypassEnabled?: boolean;
  /** Alarm background choice: default, free:<name>, pro:<name>, or photo. */
  alarmBackground?: string;
  /** A user-chosen photo URI for the alarm background. */
  alarmBackgroundPhoto?: string;
  /** Personalised ads switch from Privacy choices. Off means no ad profile. */
  personalisedAds?: boolean;
}

/** Saved XP, daily quest progress and badges. All local. */
export interface Progress {
  xp: number;
  /** Day key of the quest board, for example 2026-12-24. */
  questDate: string;
  /** Progress for each quest on `questDate`. */
  quests: Record<string, number>;
  /** Quest ids that already paid their XP today. */
  claimed: string[];
  /** Badge ids the user has earned. */
  badges: string[];
  /** How many daily quests are finished, all time. */
  questsDone: number;
  /** How many Morning Launch sessions were started. */
  launches: number;
  /** How many breathing sessions were finished. */
  breaths: number;
}

/** The signed-in user, or a guest-only local profile. */
export interface Account {
  /** Supabase auth user id. Missing for a local-only profile. */
  id?: string;
  name: string;
  email: string;
  /** Public avatar URL from Google or the profile row. */
  avatarUrl?: string;
  /** The user's own code from profiles.referral_code. */
  referralCode?: string;
  /** How the user signed in. */
  method: "google" | "email" | "phone" | "test";
  /** Phone number, when the user signed in with a number. */
  phone?: string;
  /** True when this is a local preview and not a real provider account. */
  preview?: boolean;
  at: number;
}

/** One school period. day: 0 = Sunday. */
export interface ClassEntry {
  id: string;
  subject: string;
  room: string;
  day: number;
  hour: number;
  minute: number;
  /** Minutes before the class to remind. 0 = at the start. */
  remindBefore: number;
  enabled: boolean;
}

export interface WakeLog {
  date: string;
  at: number;
  missions: MissionId[];
  /** Snoozes used before this wake-up. Missing in older saves. */
  snoozes?: number;
  /** Seconds from the alarm screen opening to the last mission. Missing in older saves. */
  missionSeconds?: number;
}

/** One finished focus block, used by the leaderboard. */
export interface FocusEntry {
  at: number;
  minutes: number;
}

export interface RingPayload {
  id: string;
  kind: "alarm" | "timer";
  title: string;
  label: string;
  sound: SoundId;
  missions: MissionId[];
  difficulty: Difficulty;
  missionTargets?: Partial<Record<MissionId, number>>;
  snoozeMin: number;
  snoozeLimit: number;
  ramp: boolean;
  loud: boolean;
  wakeCheck: boolean;
  checkDelay: number;
  wakeQuote?: string;
  alarmId?: string;
  once?: boolean;
  /** True when the native Android service owns the audio. */
  native?: boolean;
  /** Snoozes used before this ring, used by the score. */
  snoozes?: number;
  /** Extra-loud: ramp to maximum and enforce media volume. */
  extraLoud?: boolean;
}

export interface PendingSnooze {
  id: string;
  at: number;
  ring: RingPayload;
  used: number;
}

export interface WakeCheck {
  id: string;
  at: number;
  ring: RingPayload;
}

export interface TimerState {
  /** Length of the current phase, in ms. */
  total: number;
  endsAt: number | null;
  pausedLeft: number | null;
  method: TimerMethodId;
  phase: TimerPhase;
  /** Current focus block, starting at 1. */
  round: number;
  theme: TimerThemeId;
  /** Which kind of break is running, or null during focus. */
  breakKind: "manual" | "short" | "long" | null;
  /** Focus time saved when a manual break starts. */
  focusLeft: number | null;
  /** Focus sessions finished in this run. */
  cycles: number;
  /** Focus sessions finished since the last long break. */
  sinceLongBreak: number;
  /** Unique id for this run, kept across app restarts. */
  sessionId: string;
  /** When this run started, for the saved record. */
  startedAt: number | null;
}

export interface AppState {
  alarms: Alarm[];
  settings: Settings;
  timetable: ClassEntry[];
  timer: TimerState;
  snoozes: PendingSnooze[];
  checks: WakeCheck[];
  log: WakeLog[];
  /** Finished focus blocks. */
  focusLog: FocusEntry[];
  /** The signed-in user, or null for guest use. */
  account: Account | null;
  /** True when the user chose guest mode. Alarms work with no account. */
  guest: boolean;
  /** True after the user ticks the terms box at sign-in. */
  acceptedTerms: boolean;
  /** True after the first alarm walkthrough is done. */
  onboarded: boolean;
  /** Gamification data. Missing in older saves, so it is merged with a default. */
  progress: Progress;
}
