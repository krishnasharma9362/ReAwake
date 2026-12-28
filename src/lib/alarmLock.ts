import type { Alarm } from "../types";
import { nextOccurrence } from "./time";

export interface LockWindow {
  /** When the lock starts. */
  from: number;
  /** When the alarm rings, so the lock ends. */
  until: number;
}

/**
 * The lock window for an alarm. It starts some minutes before the next ring
 * and stops at the ring time. A lock is only on when the user turned it on and
 * the alarm is enabled. This is an app-level lock: it stops a change inside
 * ReWakey. Android owns the power button and the uninstall screen.
 */
export function lockWindow(alarm: Alarm, now = new Date()): LockWindow | null {
  if (!alarm.lockEnabled || !alarm.enabled) return null;
  const minutes = Math.max(1, Math.min(60, alarm.lockMinutes ?? 10));
  const ring = nextOccurrence(alarm, now);
  if (!ring) return null;
  const from = ring.getTime() - minutes * 60_000;
  if (now.getTime() < from) return null;
  return { from, until: ring.getTime() };
}

export function isAlarmLocked(alarm: Alarm, now = new Date()): boolean {
  return lockWindow(alarm, now) !== null;
}

/** A short line for a row: "Locked · 6 min left" or the plain setting. */
export function lockLabel(alarm: Alarm, now = new Date()): string {
  if (!alarm.lockEnabled) return "Lock off";
  const window = lockWindow(alarm, now);
  if (!window) return `Locks ${alarm.lockMinutes ?? 10} min before`;
  const left = Math.max(0, Math.ceil((window.until - now.getTime()) / 60_000));
  return `Locked · ${left} min`;
}

export function lockRemainingMs(alarm: Alarm, now = new Date()): number {
  const window = lockWindow(alarm, now);
  return window ? Math.max(0, window.until - now.getTime()) : 0;
}
