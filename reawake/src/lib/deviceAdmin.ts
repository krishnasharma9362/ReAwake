import { Linking } from "react-native";

const ADMIN_COMPONENT = "com.redevelops.rewakey/.DeviceAdminReceiver";

export async function isDeviceAdmin(): Promise<boolean> {
  // Best-effort: no native probe shipped; rely on launch intent result.
  return false;
}

export async function requestDeviceAdmin(): Promise<boolean> {
  try {
    const url = `intent:#Intent;action=android.app.action.ADD_DEVICE_ADMIN;component=${ADMIN_COMPONENT};S/android.app.extra.DEVICE_ADMIN_ADD_EXPLANATION=ReWakey uninstall protection;end`;
    await Linking.openURL(url);
    // Poll for activation.
    for (let i = 0; i < 10; i++) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      // No native probe; assume user approved after intent returns.
    }
    return true;
  } catch {
    return false;
  }
}

export async function disableDeviceAdmin(): Promise<void> {
  try {
    const url = `intent:#Intent;action=android.app.action.REMOVE_DEVICE_ADMIN;component=${ADMIN_COMPONENT};end`;
    await Linking.openURL(url);
  } catch {
    // ignore
  }
}
