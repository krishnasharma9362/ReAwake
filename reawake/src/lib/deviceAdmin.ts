import { NativeModules, Platform } from "react-native";

interface DeviceAdminNative {
  isDeviceAdmin(): Promise<boolean>;
  requestDeviceAdmin(): Promise<boolean>;
  disableDeviceAdmin(): Promise<boolean>;
}

const native = NativeModules.DeviceAdmin as DeviceAdminNative | undefined;

export const deviceAdminAvailable = Platform.OS === "android" && !!native;

export async function isDeviceAdminActive(): Promise<boolean> {
  if (!native) return false;
  try {
    return await native.isDeviceAdmin();
  } catch {
    return false;
  }
}

export async function requestDeviceAdmin(): Promise<boolean> {
  if (!native) return false;
  try {
    await native.requestDeviceAdmin();
    // The system dialog is modal, so poll for the resulting state.
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (await native.isDeviceAdmin()) return true;
    }
    return await native.isDeviceAdmin();
  } catch {
    return false;
  }
}

export async function disableDeviceAdmin(): Promise<boolean> {
  if (!native) return false;
  try {
    await native.disableDeviceAdmin();
    return !(await native.isDeviceAdmin());
  } catch {
    return false;
  }
}
