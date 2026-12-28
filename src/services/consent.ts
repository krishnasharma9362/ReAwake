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

export interface PrivacyOptionsResult {
  ok: boolean;
  message: string;
}

export async function showPrivacyOptions(): Promise<PrivacyOptionsResult> {
  try {
    const info = await AdsConsent.requestInfoUpdate();
    if (info.privacyOptionsRequirementStatus !== "REQUIRED") {
      return { ok: false, message: "Privacy options are not required in your region." };
    }
    await AdsConsent.showPrivacyOptionsForm();
    return { ok: true, message: "Privacy options opened." };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      message: `Privacy options form is not available: ${detail}`,
    };
  }
}
