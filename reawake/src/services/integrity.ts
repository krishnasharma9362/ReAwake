import { supabase } from "../lib/supabase";

export type IntegrityAction = "sign_in" | "purchase" | "promo" | "referral";

export interface IntegrityResult {
  ok: boolean;
  message?: string;
}

export async function getIntegrityToken(_action: IntegrityAction): Promise<string | null> {
  return null;
}

export async function verifyIntegrity(action: IntegrityAction): Promise<IntegrityResult> {
  const token = await getIntegrityToken(action);
  if (!token) {
    return { ok: true };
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
