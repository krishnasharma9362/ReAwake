import { NativeEventEmitter, NativeModules, Platform } from "react-native";

interface DeviceAdminNative {
  isDeviceAdmin(): Promise<boolean>;
  requestDeviceAdmin(): Promise<boolean>;
  disableDeviceAdmin(): Promise<boolean>;
  addListener?: (eventName: string) => void;
  removeListeners?: (count: number) => void;
}

const native = NativeModules.DeviceAdmin as DeviceAdminNative | undefined;

export const deviceAdminAvailable = Platform.OS === "android" && !!native;

/** Read the real Android Device Admin state for this app. */
export async function isDeviceAdminActive(): Promise<boolean> {
  if (!native) return false;
  try {
    return await native.isDeviceAdmin();
  } catch {
    return false;
  }
}

/**
 * Open the Android "Activate device admin" screen.
 *
 * The native module resolves the promise only when Android reports the real
 * result: active, or back from the dialog without activation. The old code
 * polled a timer while the system dialog was in front, and a paused JS timer
 * made a successful activation look like a failure.
 */
export async function requestDeviceAdmin(): Promise<boolean> {
  if (!native) return false;
  try {
    return await native.requestDeviceAdmin();
  } catch {
    return isDeviceAdminActive();
  }
}

/** Turn device admin off from inside the app and confirm the real state. */
export async function disableDeviceAdmin(): Promise<boolean> {
  if (!native) return false;
  try {
    await native.disableDeviceAdmin();
    return !(await native.isDeviceAdmin());
  } catch {
    return false;
  }
}

/** Listen for real changes from Android (enabled or disabled in system settings). */
export function watchDeviceAdmin(listener: (active: boolean) => void): () => void {
  if (!native || !native.addListener || !native.removeListeners) return () => undefined;
  try {
    const emitter = new NativeEventEmitter(native as never);
    const sub = emitter.addListener("DeviceAdminChanged", (event: { active?: boolean }) => {
      listener(Boolean(event?.active));
    });
    return () => sub.remove();
  } catch {
    return () => undefined;
  }
}
