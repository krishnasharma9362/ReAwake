import type { AppState, Progress, WakeLog } from "../types";
import { dateKey, streakFrom } from "./time";

/** XP for one finished wake-up, and the extra for getting up early. */
export const XP_WAKE = 20;
export const XP_EARLY = 5;
/** One XP for every five focus minutes. */
export const XP_FOCUS_PER_MINUTE = 0.2;
/** One XP for every finished badge. */
export const XP_BADGE = 15;

const LEVEL_TITLES = [
  "Rookie",
  "Early Bird",
  "Morning Owl",
  "Sunrise",
  "Focus Fox",
  "Study Hawk",
  "Dawn Master",
  "ReWakey Legend",
];

export interface LevelInfo {
  level: number;
  title: string;
  /** XP inside the current level. */
  into: number;
  /** XP needed to reach the next level. */
  need: number;
  /** 0 to 1, for the progress bar. */
  pct: number;
}

/** Level 1 needs 100 XP. Each level after that needs 20% more. */
export function levelFor(xp: number): LevelInfo {
  const safe = Math.max(0, Math.floor(xp));
  let level = 1;
  let start = 0;
  let need = 100;
  while (safe >= start + need) {
    start += need;
    level += 1;
    need = Math.round(need * 1.2);
  }
  const into = safe - start;
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    into,
    need,
    pct: Math.max(0, Math.min(1, into / need)),
  };
}

export interface DailyQuest {
  id: string;
  title: string;
  hint: string;
  icon: string;
  target: number;
  unit: string;
  xp: number;
}

export const DAILY_QUESTS: DailyQuest[] = [
  {
    id: "wake",
    title: "Wake up with a mission",
    hint: "Finish the mission on a ringing alarm.",
    icon: "🌅",
    target: 1,
    unit: "",
    xp: 30,
  },
  {
    id: "focus",
    title: "Focus for 25 minutes",
    hint: "Any focus block counts.",
    icon: "⏳",
    target: 25,
    unit: "min",
    xp: 25,
  },
  {
    id: "launch",
    title: "Start a Morning Launch",
    hint: "One tap from waking to studying.",
    icon: "🚀",
    target: 1,
    unit: "",
    xp: 15,
  },
  {
    id: "breath",
    title: "Breathe for one minute",
    hint: "Calm down in the Sleep section.",
    icon: "🫧",
    target: 1,
    unit: "",
    xp: 10,
  },
];

export function questById(id: string): DailyQuest | null {
  return DAILY_QUESTS.find((quest) => quest.id === id) ?? null;
}

/** True when the quest board was saved on an earlier day. */
export function questsStale(progress: Progress, now: Date = new Date()): boolean {
  return progress.questDate !== dateKey(now);
}

/** Progress for one quest today. A new day starts at zero. */
export function questValue(progress: Progress, questId: string, now: Date = new Date()): number {
  if (questsStale(progress, now)) return 0;
  return progress.quests[questId] ?? 0;
}

export function questDone(progress: Progress, quest: DailyQuest, now: Date = new Date()): boolean {
  return questValue(progress, quest.id, now) >= quest.target;
}

export function questClaimed(progress: Progress, questId: string, now: Date = new Date()): boolean {
  if (questsStale(progress, now)) return false;
  return progress.claimed.includes(questId);
}

export function questsDoneToday(progress: Progress, now: Date = new Date()): number {
  return DAILY_QUESTS.filter((quest) => questClaimed(progress, quest.id, now)).length;
}

/** XP for one wake-up. Early birds get a small bonus. */
export function wakeXp(entry: WakeLog): number {
  const at = new Date(entry.at);
  const early = at.getHours() < 7;
  return XP_WAKE + (early ? XP_EARLY : 0);
}

export interface Badge {
  id: string;
  name: string;
  hint: string;
  icon: string;
}

export const BADGES: Badge[] = [
  { id: "firstWake", name: "First light", icon: "🌅", hint: "Wake up with one mission." },
  { id: "streak3", name: "Three in a row", icon: "🔥", hint: "Keep a 3-day wake streak." },
  { id: "streak7", name: "Week warrior", icon: "🏆", hint: "Keep a 7-day wake streak." },
  { id: "focus5", name: "Deep worker", icon: "🧠", hint: "Finish 5 focus blocks." },
  { id: "focus60", name: "Focus hour", icon: "⏳", hint: "Focus for 60 minutes in one day." },
  { id: "launch", name: "Morning launcher", icon: "🚀", hint: "Start a Morning Launch." },
  { id: "breath", name: "Calm mind", icon: "🫧", hint: "Finish a breathing session." },
  { id: "level5", name: "Rising star", icon: "⭐", hint: "Reach level 5." },
  { id: "quests10", name: "Quest keeper", icon: "✅", hint: "Finish 10 daily quests." },
  { id: "missions5", name: "Mission mix", icon: "🎲", hint: "Use 5 different missions." },
];

export function badgeById(id: string): Badge | null {
  return BADGES.find((badge) => badge.id === id) ?? null;
}

/** Every badge the current state has earned. */
export function earnedBadges(state: AppState): string[] {
  const progress = state.progress;
  const streak = streakFrom(state.log);
  const missions = new Set<string>();
  state.log.forEach((entry) => entry.missions.forEach((mission) => missions.add(mission)));

  const dayFocus = new Map<string, number>();
  state.focusLog.forEach((entry) => {
    const key = dateKey(new Date(entry.at));
    dayFocus.set(key, (dayFocus.get(key) ?? 0) + entry.minutes);
  });
  const bestFocusDay = Math.max(0, ...Array.from(dayFocus.values()));

  const earned: string[] = [];
  if (state.log.length > 0) earned.push("firstWake");
  if (streak >= 3) earned.push("streak3");
  if (streak >= 7) earned.push("streak7");
  if (state.focusLog.length >= 5) earned.push("focus5");
  if (bestFocusDay >= 60) earned.push("focus60");
  if (progress.launches > 0) earned.push("launch");
  if (progress.breaths > 0) earned.push("breath");
  if (levelFor(progress.xp).level >= 5) earned.push("level5");
  if (progress.questsDone >= 10) earned.push("quests10");
  if (missions.size >= 5) earned.push("missions5");
  return earned;
}
