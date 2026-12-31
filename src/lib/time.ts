import type { Alarm } from "../types";

export const DAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"];
export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function clock(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function seconds(date: Date): string {
  return pad(date.getSeconds());
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fireKey(date: Date, time: string): string {
  return `${dateKey(date)}|${time}`;
}

export function greeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function longDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function alarmTime(alarm: Alarm): string {
  return `${pad(alarm.hour)}:${pad(alarm.minute)}`;
}

export function repeatLabel(days: number[]): string {
  if (days.length === 0) return "Once";
  if (days.length === 7) return "Every day";
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.join() === [1, 2, 3, 4, 5].join()) return "Weekdays";
  if (sorted.join() === [0, 6].join()) return "Weekends";
  return sorted.map((day) => DAY_NAMES[day].slice(0, 3)).join(", ");
}

/** Clamp a typed or wheel time into the real clock range. */
export function clampTime(hour: number, minute: number): { hour: number; minute: number } {
  const safeHour = Number.isFinite(hour) ? Math.trunc(hour) : 0;
  const safeMinute = Number.isFinite(minute) ? Math.trunc(minute) : 0;
  return {
    hour: Math.min(23, Math.max(0, safeHour)),
    minute: Math.min(59, Math.max(0, safeMinute)),
  };
}

/**
 * The next time this alarm rings. It is always strictly after `from`, so a
 * saved alarm can never ring in the past or at the moment of saving.
 */
export function nextOccurrence(alarm: Alarm, from: Date): Date | null {
  if (!alarm.enabled) return null;
  const time = clampTime(alarm.hour, alarm.minute);
  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(from);
    candidate.setDate(from.getDate() + offset);
    candidate.setHours(time.hour, time.minute, 0, 0);
    if (candidate.getTime() <= from.getTime()) continue;
    if (alarm.days.length === 0 || alarm.days.includes(candidate.getDay())) {
      return candidate;
    }
  }
  return null;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secondsLeft = total % 60;
  if (hours > 0) return `${hours}h ${pad(minutes)}m`;
  if (minutes > 0) return `${minutes}m ${pad(secondsLeft)}s`;
  return `${secondsLeft}s`;
}

export function formatTimer(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secondsLeft = total % 60;
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(secondsLeft)}`;
  return `${pad(minutes)}:${pad(secondsLeft)}`;
}

export function id(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function streakFrom(log: { date: string }[]): number {
  const days = new Set(log.map((entry) => entry.date));
  let streak = 0;
  const cursor = new Date();
  // A missing today does not break the streak until the day is over.
  if (!days.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  for (let i = 0; i < 365; i += 1) {
    if (!days.has(dateKey(cursor))) break;
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
