import type { Settings, TimerMethodId } from "../types";
import { timerMethod } from "./timerMethods";

/** Standard Pomodoro defaults, as the product brief asks for. */
export const POMODORO_DEFAULTS = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  longBreakAfter: 4,
};

export type BreakKind = "short" | "long";

export function clampMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Focus length for a method in ms. Pomodoro uses the user's own settings.
 * The other methods keep their own published lengths.
 */
export function focusLengthMs(settings: Settings, method: TimerMethodId): number {
  const model = timerMethod(method);
  const minutes =
    method === "pomodoro"
      ? clampMinutes(settings.pomodoroFocusMin, 1, 180)
      : model.focus > 0
        ? model.focus
        : 25;
  return minutes * 60_000;
}

export function shortBreakMs(settings: Settings, method: TimerMethodId): number {
  const model = timerMethod(method);
  const minutes =
    method === "pomodoro"
      ? clampMinutes(settings.pomodoroShortBreakMin, 1, 60)
      : Math.max(1, model.rest || 5);
  return minutes * 60_000;
}

export function longBreakMs(settings: Settings, method: TimerMethodId): number {
  if (method === "pomodoro") {
    return clampMinutes(settings.pomodoroLongBreakMin, 1, 120) * 60_000;
  }
  const model = timerMethod(method);
  // Methods with breaks get a long rest after the last round.
  return Math.max(1, model.rest || 15) * 3 * 60_000;
}

/** A long break follows every N finished focus sessions. */
export function nextBreakKind(
  settings: Settings,
  method: TimerMethodId,
  sinceLongBreak: number,
): BreakKind | null {
  if (timerMethod(method).rest <= 0) return null;
  const after =
    method === "pomodoro"
      ? clampMinutes(settings.pomodoroLongBreakAfter, 2, 12)
      : Math.max(2, timerMethod(method).rounds);
  return sinceLongBreak > 0 && sinceLongBreak % after === 0 ? "long" : "short";
}

/** Plain label used on buttons and notices. */
export function breakMinutesLabel(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  return `${minutes} min`;
}

/** Duration choices for the manual Break button. */
export const BREAK_CHOICES = [5, 10, 15, 20];

/** A timer run is over when there is no end time and no paused time left. */
export function timerIdle(timer: { endsAt: number | null; pausedLeft: number | null }): boolean {
  return timer.endsAt === null && timer.pausedLeft === null;
}
