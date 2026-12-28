import { NativeModules, Platform } from "react-native";
import type { AppLogo } from "../types";

type AppIconNative = {
  setLogo: (white: boolean) => Promise<boolean>;
  getLogo: () => Promise<boolean>;
};

function native(): AppIconNative | null {
  if (Platform.OS !== "android") return null;
  const module = (NativeModules as { AppIcon?: AppIconNative }).AppIcon;
  return module ?? null;
}

export const CAN_SWITCH_LAUNCHER_ICON = native() !== null;

/**
 * Enable the launcher entry for the chosen logo and disable the other one.
 * The two entries are aliases of the same activity, so alarms, notifications
 * and links do not change. The native side saves the choice itself, so a
 * reboot keeps it even when the app never starts.
 */
export async function applyAppLogo(logo: AppLogo): Promise<boolean> {
  const module = native();
  if (!module) return false;
  try {
    return await module.setLogo(logo === "white");
  } catch {
    return false;
  }
}

/** Read the logo Android is showing right now. */
export async function readAppLogo(): Promise<AppLogo | null> {
  const module = native();
  if (!module) return null;
  try {
    return (await module.getLogo()) ? "white" : "black";
  } catch {
    return null;
  }
}
