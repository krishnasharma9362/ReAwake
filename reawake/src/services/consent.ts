import { Platform } from "react-native";

export async function requestConsent(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    const { AdsConsent, AdsConsentStatus } = await import("react-native-google-mobile-ads");
    const consentInfo = await AdsConsent.requestInfoUpdate();
    if (consentInfo.isConsentFormAvailable && consentInfo.status === AdsConsentStatus.REQUIRED) {
      await AdsConsent.showForm();
    }
  } catch {
    // Fail-safe: no consent UI on error.
  }
}

export async function showPrivacyOptions(): Promise<void> {
  try {
    const { AdsConsent } = await import("react-native-google-mobile-ads");
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    // ignore
  }
}
