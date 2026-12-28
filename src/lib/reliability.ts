import * as Notifications from "expo-notifications";
import { Linking, Platform } from "react-native";
import { engineStatus, openEngineSettings, type EngineStatus } from "./alarmEngine";

/**
 * Android gives an app only limited control over alarms. These helpers read the
 * real system state and open the real, app-specific screens. Nothing here
 * claims more power than Android grants.
 */
export type PermissionState = "granted" | "denied" | "undetermined" | "unknown";

/** One honest state for a system permission, used by the reliability cards. */
export type CheckState = "allowed" | "not_allowed" | "attention" | "unavailable" | "unknown";

export function checkFromBoolean(value: boolean | null | undefined): CheckState {
  if (value === true) return "allowed";
  if (value === false) return "not_allowed";
  return "unknown";
}

export function checkText(state: CheckState): string {
  if (state === "allowed") return "Allowed";
  if (state === "not_allowed") return "Not allowed";
  if (state === "attention") return "Needs attention";
  if (state === "unavailable") return "Not available on this Android version";
  return "Unable to verify";
}

export function checkTone(state: CheckState): "success" | "danger" | "muted" {
  if (state === "allowed") return "success";
  if (state === "not_allowed" || state === "attention") return "danger";
  return "muted";
}

export async function notificationPermission(): Promise<PermissionState> {
  if (Platform.OS === "web") return "unknown";
  try {
    const status = await Notifications.getPermissionsAsync();
    if (status.granted) return "granted";
    if (status.status === "denied") return "denied";
    if (status.status === "undetermined") return "undetermined";
    return "unknown";
  } catch {
    return "unknown";
  }
}

export async function askNotificationPermission(): Promise<PermissionState> {
  if (Platform.OS === "web") return "unknown";
  try {
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted ? "granted" : "denied";
  } catch {
    return "unknown";
  }
}

/** The app's own page in Android Settings. This is the safe fallback. */
export async function openAppSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Some devices have no settings handler. The screen text still explains it.
  }
}

type IntentLink = { sendIntent?: (action: string) => Promise<void> };

/**
 * Open the system screen for exact alarms. Returns false when the phone has no
 * handler, so the caller can fall back to the app settings page.
 */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    await openEngineSettings("exact");
    return true;
  } catch {
    // Fall through to the generic intent below.
  }
  const link = Linking as unknown as IntentLink;
  if (typeof link.sendIntent !== "function") return false;
  try {
    await link.sendIntent("android.settings.REQUEST_SCHEDULE_EXACT_ALARM");
    return true;
  } catch {
    return false;
  }
}

/**
 * Ask for an exemption for ReWakey's own package, not for the whole phone.
 * The native module sends ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS with the
 * package URI. Android shows one dialog for this app only. If the phone does not
 * allow that dialog, the app's own App Info page opens instead.
 */
export async function openBatteryRequest(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    await openEngineSettings("battery");
    return true;
  } catch {
    // Fall back to App Info below.
  }
  await openAppSettings();
  return false;
}

/** The full-screen intent access screen for this app. */
export async function openFullScreenSettings(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    await openEngineSettings("fullscreen");
    return true;
  } catch {
    await openAppSettings();
    return false;
  }
}

/** This app's own notification settings page. */
export async function openNotificationSettings(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    await openEngineSettings("notifications");
    return true;
  } catch {
    await openAppSettings();
    return false;
  }
}

/**
 * The brand autostart page. Samsung, Xiaomi and the other big brands add
 * their own background switch. The native side knows the pages and falls back
 * to App Info when the phone does not have one.
 */
export async function openAutostartSettings(): Promise<boolean> {
  if (Platform.OS !== "android") return false;
  try {
    await openEngineSettings("autostart");
    return true;
  } catch {
    await openAppSettings();
    return false;
  }
}

/** Short, honest instruction per brand. No promise that a page exists. */
export function autostartHelp(manufacturer: string | undefined): string {
  const brand = (manufacturer ?? "").toLowerCase();
  if (brand.includes("samsung")) return "Settings > Battery > Background usage limits. Keep ReWakey out of Sleeping apps.";
  if (brand.includes("xiaomi") || brand.includes("redmi") || brand.includes("poco")) return "Security > Permissions > Autostart. Turn ReWakey on.";
  if (brand.includes("realme")) return "Settings > Battery > App management. Allow ReWakey to run in the background.";
  if (brand.includes("oppo")) return "Settings > Battery > App battery management. Allow background activity.";
  if (brand.includes("vivo") || brand.includes("iqoo")) return "Settings > Battery > Background power use. Allow ReWakey.";
  if (brand.includes("oneplus")) return "Settings > Battery > Battery optimisation. Set ReWakey to Do not optimise.";
  if (brand.includes("huawei") || brand.includes("honor")) return "Settings > Battery > App launch. Manage ReWakey by hand.";
  return "Some brands add their own battery limits. Allow ReWakey in the phone battery settings.";
}

/** Read the real engine state again, for example when the app resumes. */
export async function readEngineStatus(): Promise<EngineStatus | null> {
  return engineStatus();
}

/** Plain facts about what the app can and cannot protect. No promises. */
export const RELIABILITY_FACTS: string[] = [
  "Alarms are scheduled in Android itself. They keep their time when the app is closed.",
  "The alarm sound comes from a foreground service, so it keeps playing when the screen is off.",
  "Scheduled alarms are restored after a restart, unless Android blocks the app.",
  "If you force-stop ReWakey Alarm in Android settings, Android cancels its alarms until you open the app again.",
  "No app can stop you from powering off the phone, force-stopping it or uninstalling it.",
  "Battery saving can delay alarms on some phones. An exemption helps, but it is your choice.",
  "Samsung and some other brands add their own background limits. Sleep the app only if you accept later alarms.",
];

/** Extra step that some Samsung phones need after the Android exemption. */
export const SAMSUNG_HINT =
  "On Samsung phones, also open Settings > Battery > Background usage limits and make sure ReWakey Alarm is not in \"Sleeping apps\" or \"Deep sleeping apps\".";
