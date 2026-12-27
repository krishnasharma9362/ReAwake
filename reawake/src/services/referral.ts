import { supabase } from "../lib/supabase";
import { verifyIntegrity } from "./integrity";

export const referralService = (account: { id?: string } | null) => ({
  async recordReferral(code: string) {
    const integrity = await verifyIntegrity("referral");
    if (!integrity.ok) return { ok: false, message: integrity.message ?? "Integrity failed" };
    if (!supabase || !account?.id) return { ok: false, message: "Not signed in." };
    try {
      const { data, error } = await supabase.functions.invoke("record-referral", {
        body: { code },
      });
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: (data as { message?: string })?.message ?? "Referral recorded." };
    } catch {
      return { ok: false, message: "Could not record referral." };
    }
  },
  async status() {
    if (!supabase || !account?.id) return { referred: false };
    try {
      const { data } = await supabase.functions.invoke("referral-status", { body: {} });
      return { referred: Boolean((data as { referred?: boolean })?.referred) };
    } catch {
      return { referred: false };
    }
  },
});
