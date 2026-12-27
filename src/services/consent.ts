import { AdsConsent, AdsConsentStatus } from "react-native-google-mobile-ads";

export interface ConsentResult {
  canRequestAds: boolean;
  status: string;
}

export async function requestConsent(): Promise<ConsentResult> {
  try {
    const info = await AdsConsent.requestInfoUpdate();
    if (info.isConsentFormAvailable && info.status === AdsConsentStatus.REQUIRED) {
      await AdsConsent.showForm();
    }
    const updated = await AdsConsent.requestInfoUpdate();
    return {
      canRequestAds: updated.canRequestAds,
      status: String(updated.status),
    };
  } catch {
    return { canRequestAds: false, status: "error" };
  }
}

export async function showPrivacyOptions(): Promise<void> {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    // Ignore; the form may not be required.
  }
}
