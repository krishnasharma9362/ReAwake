/**
 * Types for the native alarm bridge. The Android engine owns the real alarm
 * schedule; these are the shapes that cross the bridge.
 */

/** One alarm as Android needs it. Times are local wall-clock values. */
export interface NativeAlarmInput {
  id: string;
  hour: number;
  minute: number;
  /** 0 = Sunday. Empty means one time only. */
  days: number[];
  label: string;
  /** Bundled sound id. Android maps it to a raw resource. */
  sound: string;
  /** A file:// path for a phone sound, or null. */
  soundUri: string | null;
  /** Stable mission ids, so the ring screen opens the selected mission. */
  missionIds: string[];
  /** Mission names for the alarm notice. */
  mission: string;
  snoozeMin: number;
  snoozeLimit: number;
  /** Start quiet and rise to maxVolume. */
  ramp: boolean;
  startVolume: number;
  rampSeconds: number;
  maxVolume: number;
  vibrate: boolean;
  fullScreen: boolean;
  ringMinutes: number;
  enabled: boolean;
  /** Raise the phone media volume while this alarm rings, then put it back. */
  boostSystemVolume: boolean;
  /** Extra-loud: ramp to max and hold the media stream at max until stop. */
  extraLoud?: boolean;
  /** "media" plays through the media stream, "alarm" through the alarm stream. */
  audioMode: "media" | "alarm";
}

export interface EngineReport {
  scheduled: number;
  exactAllowed: boolean;
  nextTriggerAt: number;
  lastScheduledAt: number;
  lastError: string;
  errors: string[];
}

export interface RegisteredAlarm {
  id: string;
  triggerAt: number;
}

export interface RingingAlarm extends NativeAlarmInput {
  startedAt: number;
  fromSnooze: boolean;
  /** Snoozes used before this ring. */
  snoozeCount?: number;
  /** Set when this ring is a Wake-up Check instead of an alarm. */
  wakeCheckId?: string | null;
}

/** One line of the native ring log, shown on the Reliability page. */
export interface RingLogEntry {
  at: number;
  id: string;
  kind: string;
  fullScreenAllowed: boolean;
  fullScreenIntent: boolean;
  activityStarted: boolean;
  serviceStartBlocked: boolean;
  sdk: number;
}

export interface EngineStatus {
  sdk: number;
  /** Phone maker, so a Samsung-only note can be shown. */
  manufacturer?: string;
  exactAllowed: boolean;
  notificationsAllowed: boolean;
  fullScreenAllowed: boolean;
  batteryUnrestricted: boolean;
  registered: RegisteredAlarm[];
  nextTriggerAt: number;
  lastScheduledAt: number;
  lastError: string;
  ringing: RingingAlarm | null;
  alarmVolume: { current: number; max: number } | null;
  ringLog?: RingLogEntry[];
}

export type SettingsTarget =
  | "exact"
  | "fullscreen"
  | "battery"
  | "batteryList"
  | "notifications"
  | "autostart"
  | "app";

export interface VolumeBlockedEvent {
  key: string;
}
