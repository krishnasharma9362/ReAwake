import type { Alarm, FocusEntry, WakeLog } from "../types";
import { dateKey, streakFrom } from "./time";

/**
 * ReAwake score, version 1.
 *
 * Only data this app actually records is used:
 * - a wake-up entry (`WakeLog`) for a finished alarm;
 * - the wake time, for the early bonus;
 * - the mission duration and snooze count when this build recorded them;
 * - finished focus blocks (`FocusEntry`);
 * - enabled alarms, to work out the planned-day success rate.
 *
 * Missing older fields earn no points. They are never guessed.
 *
 * Formula for one period:
 *   wake-ups         40 each
 *   early bonus      10 each for 07:00 or earlier
 *   mission speed    0..30, slower than 10 minutes gives 0
 *   snooze penalty   -5 each
 *   focus            1 per 10 finished minutes
 *   streak           10 per current day, capped at 100
 *   consistency      0..20, from wake-ups divided by planned days
 *
 * The server can receive the same breakdown and compare users with this one
 * formula. `SCORE_VERSION` must change if the weights change.
 */
export const SCORE_VERSION = 1;
export type ScorePeriod = "daily" | "weekly" | "all";

export interface ScoreBreakdown {
  version: number;
  period: ScorePeriod;
  total: number;
  wakeUps: number;
  wakePoints: number;
  earlyBonuses: number;
  missionPoints: number;
  snoozePenalty: number;
  focusMinutes: number;
  focusPoints: number;
  streak: number;
  streakPoints: number;
  successRate: number;
  consistencyPoints: number;
  plannedDays: number;
}

const DAY = 86_400_000;

function startOfDay(value: Date): Date {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

/** The first day of the period, including today. */
export function periodStart(period: ScorePeriod, now = new Date()): Date {
  if (period === "daily") return startOfDay(now);
  if (period === "weekly") {
    const start = startOfDay(now);
    start.setDate(start.getDate() - 6);
    return start;
  }
  return new Date(0);
}

function periodLog(log: WakeLog[], period: ScorePeriod, now: Date): WakeLog[] {
  if (period === "all") return log;
  const from = periodStart(period, now).getTime();
  return log.filter((entry) => entry.at >= from);
}

function plannedDaysIn(log: WakeLog[], alarms: Alarm[], period: ScorePeriod, now: Date): number {
  const today = startOfDay(now);
  let first = today;
  if (period === "weekly") first.setDate(first.getDate() - 6);
  if (period === "all") {
    const dates = log
      .map((entry) => new Date(`${entry.date}T00:00:00`).getTime())
      .filter((value) => Number.isFinite(value));
    if (dates.length > 0) {
      first = startOfDay(new Date(Math.min(...dates)));
    }
    // One bad old date must not make an all-time rate meaningless.
    const oldest = new Date(today);
    oldest.setDate(oldest.getDate() - 89);
    if (first < oldest) first = oldest;
  }
  let planned = 0;
  for (let at = first.getTime(); at <= today.getTime(); at += DAY) {
    const day = new Date(at).getDay();
    if (
      alarms.some(
        (alarm) =>
          alarm.enabled &&
          (alarm.days.length === 0 ? at === today.getTime() : alarm.days.includes(day)),
      )
    ) {
      planned += 1;
    }
  }
  return planned;
}

export function scoreBreakdown(
  log: WakeLog[],
  focusLog: FocusEntry[],
  alarms: Alarm[],
  period: ScorePeriod,
  now = new Date(),
): ScoreBreakdown {
  const entries = periodLog(log, period, now);
  const from = period === "all" ? 0 : periodStart(period, now).getTime();
  const focusMinutes = focusLog
    .filter((entry) => entry.at >= from)
    .reduce((sum, entry) => sum + Math.max(0, entry.minutes), 0);
  const plannedDays = plannedDaysIn(entries, alarms, period, now);

  let wakePoints = 0;
  let earlyBonuses = 0;
  let missionPoints = 0;
  let snoozePenalty = 0;
  for (const entry of entries) {
    wakePoints += 40;
    const at = new Date(entry.at);
    if (at.getHours() < 7 || (at.getHours() === 7 && at.getMinutes() === 0)) {
      earlyBonuses += 1;
    }
    if (typeof entry.missionSeconds === "number" && entry.missionSeconds >= 0) {
      // 30 points for an immediate finish, 0 at 10 minutes or more.
      missionPoints += Math.max(0, 30 - Math.floor(entry.missionSeconds / 20));
    }
    snoozePenalty += Math.max(0, entry.snoozes ?? 0) * 5;
  }

  const focusPoints = Math.floor(focusMinutes / 10);
  const streak = streakFrom(log);
  const streakPoints = Math.min(100, Math.max(0, streak) * 10);
  const successRate = plannedDays === 0 ? 0 : Math.min(1, entries.length / plannedDays);
  const consistencyPoints = Math.round(successRate * 20);
  const total = Math.max(
    0,
    wakePoints +
      earlyBonuses * 10 +
      missionPoints +
      focusPoints +
      streakPoints +
      consistencyPoints -
      snoozePenalty,
  );

  return {
    version: SCORE_VERSION,
    period,
    total,
    wakeUps: entries.length,
    wakePoints,
    earlyBonuses,
    missionPoints,
    snoozePenalty,
    focusMinutes,
    focusPoints,
    streak,
    streakPoints,
    successRate,
    consistencyPoints,
    plannedDays,
  };
}

export function periodLabel(period: ScorePeriod): string {
  if (period === "daily") return "Today";
  if (period === "weekly") return "This week";
  return "All time";
}

export { dateKey };
