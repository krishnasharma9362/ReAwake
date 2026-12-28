import { NativeModules, Platform } from "react-native";

import { supabase } from "../lib/supabase";
import { TEST_FEATURES } from "../lib/testChannels";

export type IntegrityAction = "sign_in" | "purchase" | "promo" | "referral" | "rewarded_pro";

export interface IntegrityResult {
  ok: boolean;
  message?: string;
}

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

export async function verifyIntegrity(action: IntegrityAction): Promise<IntegrityResult> {
  const token = await getIntegrityToken(action);
  if (!token) {
    // No token means the device cannot prove it is genuine. A test channel
    // build has no Play Integrity key, so it is trusted there only.
    if (TEST_FEATURES) return { ok: true };
    return { ok: false, message: "This device could not be verified." };
  }
  if (!supabase) {
    return { ok: false, message: "Integrity verification is not connected." };
  }
  try {
    const { data, error } = await supabase.functions.invoke("play-integrity-verify", {
      body: { token, action },
    });
    if (error) return { ok: false, message: error.message };
    if (data && typeof data === "object" && "ok" in data) {
      return { ok: Boolean((data as { ok?: boolean }).ok), message: (data as { message?: string }).message };
    }
    return { ok: false, message: "Unexpected integrity response." };
  } catch {
    return { ok: false, message: "Could not verify integrity." };
  }
}
