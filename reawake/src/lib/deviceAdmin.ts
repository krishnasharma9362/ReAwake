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
    return await native.requestDeviceAdmin();
  } catch {
    return false;
  }
}

export async function disableDeviceAdmin(): Promise<boolean> {
  if (!native) return false;
  try {
    return await native.disableDeviceAdmin();
  } catch {
    return false;
  }
}
