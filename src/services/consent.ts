import { AdsConsent, AdsConsentStatus } from "react-native-google-mobile-ads";

export interface ConsentResult {
  canRequestAds: boolean;
  status: string;
}

/** Ask for consent once at launch where the region requires it. */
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

export interface PrivacyState {
  /** True when ads can be requested with the current consent. */
  canRequestAds: boolean;
  /** REQUIRED, OBTAINED, NOT_REQUIRED or UNKNOWN. */
  status: string;
  /** True when Google requires a privacy options entry point here. */
  privacyOptionsRequired: boolean;
  /** True when Google has a consent form ready for this region. */
  consentFormAvailable: boolean;
  /** Short truthful line for the screen. */
  summary: string;
  /** Short truthful line about what the user can do here. */
  action: string;
}

/** Read the real consent state from Google UMP. */
export async function getPrivacyState(): Promise<PrivacyState> {
  try {
    const info = await AdsConsent.requestInfoUpdate();
    const required = String(info.privacyOptionsRequirementStatus) === "REQUIRED";
    let summary = "Consent state is not known yet.";
    if (info.status === AdsConsentStatus.OBTAINED) {
      summary = "Ad consent is saved on this phone.";
    } else if (info.status === AdsConsentStatus.REQUIRED) {
      summary = "Ad consent is required here and is not given yet.";
    } else if (info.status === AdsConsentStatus.NOT_REQUIRED) {
      summary = "Google does not require a consent form in your region.";
    }
    const action = required
      ? "Change your ad consent with the Google form or the switch below."
      : info.isConsentFormAvailable
        ? "Open the Google consent form or use the switch below."
        : "Your region has no Google form. Use the switch below for personalised ads.";
    return {
      canRequestAds: Boolean(info.canRequestAds),
      status: String(info.status),
      privacyOptionsRequired: required,
      consentFormAvailable: Boolean(info.isConsentFormAvailable),
      summary,
      action,
    };
  } catch {
    return {
      canRequestAds: false,
      status: "error",
      privacyOptionsRequired: false,
      consentFormAvailable: false,
      summary: "The ad consent state could not be read right now.",
      action: "Use the switch below. It is saved on this phone.",
    };
  }
}

export interface PrivacyOptionsResult {
  ok: boolean;
  message: string;
}

/**
 * Open the Google UMP privacy options form when one exists, else the consent
 * form. It never stops at "not required in your region": the in-app Privacy
 * choices screen always gives the user a working control.
 */
export async function showPrivacyOptions(): Promise<PrivacyOptionsResult> {
  try {
    const info = await AdsConsent.requestInfoUpdate();
    if (String(info.privacyOptionsRequirementStatus) === "REQUIRED") {
      await AdsConsent.showPrivacyOptionsForm();
      return { ok: true, message: "Privacy options saved." };
    }
    if (info.isConsentFormAvailable) {
      await AdsConsent.showForm();
      return { ok: true, message: "Consent form closed." };
    }
    return {
      ok: false,
      message: "Your region has no Google consent form. Use the switch on the Privacy choices screen.",
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      message: `The Google form did not open (${detail}). Use the switch on this screen.`,
    };
  }
}
