import { NativeModules, Platform } from "react-native";

/**
 * Play Integrity token helper.
 *
 * The client only collects a token when the device can make one. The server
 * Edge Functions decide what to do with it (see PLAY_INTEGRITY_ENFORCE in
 * supabase/DEPLOY.md). Integrity failures never block an alarm, a mission or
 * any offline feature.
 */
export type IntegrityAction = "sign_in" | "purchase" | "promo" | "referral" | "rewarded_pro";

interface PlayIntegrityNative {
  getIntegrityToken(action: string): Promise<string | null>;
}

const native = NativeModules.PlayIntegrity as PlayIntegrityNative | undefined;

export async function getIntegrityToken(action: IntegrityAction): Promise<string | null> {
  if (Platform.OS !== "android" || !native) return null;
  try {
    const token = await native.getIntegrityToken(action);
    return typeof token === "string" && token.length > 0 ? token : null;
  } catch {
    return null;
  }
}
