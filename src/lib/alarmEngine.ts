import { Platform } from "react-native";
import Native from "../../modules/restuder-alarm/src/RestuderAlarmModule";
import type {
  EngineReport,
  EngineStatus,
  NativeAlarmInput,
  RingingAlarm,
  SettingsTarget,
} from "../../modules/restuder-alarm/src/RestuderAlarm.types";
import { MISSION_MAP } from "../missions/catalog";
import type { Alarm, Settings, SoundId } from "../types";
import { soundInfo } from "./sounds";

export type {
  EngineReport,
  EngineStatus,
  NativeAlarmInput,
  RingingAlarm,
  RegisteredAlarm,
  SettingsTarget,
} from "../../modules/restuder-alarm/src/RestuderAlarm.types";

/** Native alarms exist on Android only. Web uses the in-app alarm loop. */
export const HAS_NATIVE_ENGINE = Platform.OS === "android";

/**
 * The sound Android should play when the app is closed. A bundled sound maps to
 * a raw resource. A phone sound keeps its file path when Android can read it.
 */
function nativeSound(sound: SoundId, customUri?: string | null): {
  sound: string;
  soundUri: string | null;
} {
  const info = soundInfo(sound);
  const fallback =
    info.category === "Gentle" || info.category === "Nature" || info.category === "Study"
      ? "dawn"
      : info.category === "Lo-fi" || info.category === "Energetic"
        ? "chime"
        : info.category === "Fun"
          ? "beeps"
          : "siren";
  if (info.id.startsWith("custom:") && customUri && customUri.startsWith("file://")) {
    return { sound: fallback, soundUri: customUri };
  }
  return { sound: info.id.startsWith("custom:") ? fallback : info.id, soundUri: null };
}

/** Build the payload that Android stores and schedules. */
export function nativeAlarm(
  alarm: Alarm,
  settings: Settings,
  customSounds: { id: SoundId; uri: string }[] = [],
): NativeAlarmInput {
  const custom = customSounds.find((item) => item.id === alarm.sound);
  const { sound, soundUri } = nativeSound(alarm.sound, custom?.uri ?? null);
  const extreme = settings.extremeWake;
  return {
    id: alarm.id,
    hour: alarm.hour,
    minute: alarm.minute,
    days: alarm.days,
    label: alarm.label,
    sound,
    soundUri,
    // Stable ids travel with the alarm, so the ringing screen opens the exact
    // mission the user picked. The names are for the notification text only.
    missionIds: alarm.missions,
    mission: alarm.missions
      .map((mission) => MISSION_MAP[mission]?.name ?? mission)
      .join(" + "),
    snoozeMin: alarm.snoozeMin,
    snoozeLimit: alarm.snoozeLimit,
    // Extra-loud is opt-in per alarm. It ramps to max and the native service
    // holds the media stream at max until the alarm is dismissed.
    ramp: alarm.loud || extreme || alarm.ramp,
    startVolume: alarm.loud ? Math.min(settings.wakeStartVolume, 0.3) : extreme ? settings.wakeStartVolume : 0.35,
    rampSeconds: alarm.loud ? settings.wakeRampSeconds : extreme ? settings.wakeRampSeconds : 30,
    maxVolume: alarm.loud ? 1 : extreme ? settings.wakeMaxVolume : 1,
    vibrate: settings.haptics,
    // Full-screen is not optional. An alarm that does not open over the lock
    // screen is not an alarm. Android needs the full-screen intent permission
    // on 14+; the app guides the user to grant it.
    fullScreen: true,
    ringMinutes: settings.ringDurationMin,
    enabled: alarm.enabled,
    boostSystemVolume: alarm.loud || settings.boostSystemVolume,
    extraLoud: alarm.loud,
    // Media is the only stream ReWakey rings on. There is no choice to make.
    audioMode: "media",
  };
}

function parse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/**
 * Give Android the whole alarm list. Android cancels the old schedule and
 * builds the next one for each enabled alarm, then reports what it did.
 */
export async function syncNativeAlarms(
  alarms: Alarm[],
  settings: Settings,
): Promise<EngineReport | null> {
  if (!HAS_NATIVE_ENGINE) return null;
  try {
    const payload = alarms.map((alarm) => nativeAlarm(alarm, settings, settings.customSounds));
    const raw = await Native.syncAlarms(JSON.stringify(payload));
    const report = parse<EngineReport>(raw);
    if (report) return { ...report, errors: report.errors ?? [] };
  } catch {
    // The engine is missing from this build. The in-app alarm loop still runs.
  }
  return null;
}

/** Read the real permission and schedule state. */
export async function engineStatus(): Promise<EngineStatus | null> {
  if (!HAS_NATIVE_ENGINE) return null;
  try {
    return parse<EngineStatus>(await Native.status());
  } catch {
    return null;
  }
}

/** The alarm Android is ringing right now, if any. */
export async function nativeRinging(): Promise<RingingAlarm | null> {
  if (!HAS_NATIVE_ENGINE) return null;
  try {
    const raw = await Native.ringing();
    if (!raw || raw === "null") return null;
    return parse<RingingAlarm>(raw);
  } catch {
    return null;
  }
}

/** Stop the sound after the missions are done. */
export async function stopNativeAlarm(alarmId: string | null): Promise<void> {
  if (!HAS_NATIVE_ENGINE) return;
  try {
    await Native.stopAlarm(alarmId);
  } catch {
    // Nothing is ringing.
  }
}

/** Ask Android to ring the same alarm again in a few minutes. */
export async function snoozeNativeAlarm(alarmId: string, minutes: number): Promise<void> {
  if (!HAS_NATIVE_ENGINE || minutes <= 0) return;
  try {
    await Native.snoozeAlarm(alarmId, minutes);
  } catch {
    // The in-app snooze still works while the app is open.
  }
}

/** Pause or resume the native ring sound (used by "Pause sound for 2 minutes"). */
export async function setNativeAlarmPaused(alarmId: string | null, paused: boolean): Promise<void> {
  if (!HAS_NATIVE_ENGINE || !alarmId) return;
  try {
    await Native.setAlarmPaused(alarmId, paused);
  } catch {
    // The JS player path still pauses when it is the active player.
  }
}

/** Ring through the real alarm path, not a preview player. */
export async function testNativeAlarm(
  alarm: Alarm,
  settings: Settings,
  seconds: number,
): Promise<{ triggerAt: number; exactAllowed: boolean } | null> {
  if (!HAS_NATIVE_ENGINE) return null;
  try {
    const payload = nativeAlarm(alarm, settings, settings.customSounds);
    return parse<{ triggerAt: number; exactAllowed: boolean }>(
      await Native.testAlarm(JSON.stringify(payload), seconds),
    );
  } catch {
    return null;
  }
}

/** Schedule the full-screen, looping Wake-up Check ring in Android. */
export async function scheduleNativeWakeCheck(
  checkId: string,
  at: number,
  sound: SoundId,
): Promise<boolean> {
  if (!HAS_NATIVE_ENGINE) return false;
  try {
    return await Native.scheduleWakeCheck(checkId, at, soundInfo(sound).id);
  } catch {
    return false;
  }
}

/** Stop the Wake-up Check ring and remove its schedule. */
export async function cancelNativeWakeCheck(checkId: string): Promise<void> {
  if (!HAS_NATIVE_ENGINE) return;
  try {
    await Native.cancelWakeCheck(checkId);
  } catch {
    // Nothing was scheduled.
  }
}

/** Hide the system bars on the ringing screen. */
export async function setImmersive(enabled: boolean): Promise<void> {
  if (!HAS_NATIVE_ENGINE) return;
  try {
    await Native.setImmersive(enabled);
  } catch {
    // The bars stay visible.
  }
}

export async function openEngineSettings(kind: SettingsTarget): Promise<void> {
  if (!HAS_NATIVE_ENGINE) return;
  try {
    await Native.openSettings(kind);
  } catch {
    // Android has no matching screen.
  }
}

export async function alarmStreamVolume(): Promise<{ current: number; max: number } | null> {
  if (!HAS_NATIVE_ENGINE) return null;
  try {
    const raw = await Native.alarmVolume();
    if (!raw) return null;
    const parsed = parse<{ supported?: boolean; current?: number; max?: number }>(raw);
    if (!parsed || !parsed.supported || parsed.current === undefined || parsed.max === undefined) {
      return null;
    }
    return { current: parsed.current, max: parsed.max };
  } catch {
    return null;
  }
}

export async function setAlarmStreamVolume(percent: number): Promise<boolean> {
  if (!HAS_NATIVE_ENGINE) return false;
  try {
    return await Native.setAlarmVolume(percent);
  } catch {
    return false;
  }
}

/**
 * Block the volume-down and mute keys while the ringing screen is in front.
 * This only works while ReWakey is the foreground app, which is honest about
 * what Android allows.
 */
export async function setVolumeGuard(enabled: boolean): Promise<void> {
  if (!HAS_NATIVE_ENGINE) return;
  try {
    await Native.setVolumeGuard(enabled);
  } catch {
    // The keys keep their normal behaviour.
  }
}

/** Runs the handler whenever Android reports a blocked volume key. */
export function subscribeVolumeBlocked(handler: () => void): () => void {
  if (!HAS_NATIVE_ENGINE) return () => undefined;
  try {
    const sub = Native.addListener("onVolumeBlocked", () => handler());
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}

/** Copy a short text, such as a referral code, with the Android clipboard. */
export async function copyText(text: string): Promise<boolean> {
  if (!HAS_NATIVE_ENGINE) {
    try {
      const web = globalThis as unknown as { navigator?: { clipboard?: { writeText?: (value: string) => Promise<void> } } };
      await web.navigator?.clipboard?.writeText?.(text);
      return Boolean(web.navigator?.clipboard?.writeText);
    } catch {
      return false;
    }
  }
  try {
    return await Native.copyText(text);
  } catch {
    return false;
  }
}

export async function dismissNativeNotice(): Promise<void> {
  if (!HAS_NATIVE_ENGINE) return;
  try {
    await Native.dismissNotification();
  } catch {
    // Nothing to dismiss.
  }
}
