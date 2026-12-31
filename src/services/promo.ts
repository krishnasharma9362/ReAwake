import { supabase } from "../lib/supabase";
import { promoEntitlement } from "../lib/entitlements";
import { getIntegrityToken } from "./integrity";
import { functionErrorMessage } from "./referral";
import { TEST_FEATURES } from "../lib/testChannels";
import type { Entitlement } from "../types";

/**
 * Promo codes are verified only on the server. Two code types exist:
 * 7-day and 30-day (1 month). The client never grants Pro from a typed code.
 *
 * TODO(owner): deploy the redeem-code Edge Function.
 * Contract: POST /functions/v1/redeem-code { code: string }
 * Success: { ok: true, granted_days: 7|30, expires_at: ISO string, message? }
 * Failure: { ok: false, message }
 * The function checks expiry, one-time use, usage limit, account scope and abuse.
 *
 * Until the function exists, the user sees an honest "couldn't verify" error.
 * Test code "1" works only in the test channel and never in production.
 */
export interface PromoResult {
  ok: boolean;
  message: string;
  entitlement?: Entitlement;
}

export interface PromoService {
  id: "supabase" | "test" | "disabled";
  available: boolean;
  redeem(code: string): Promise<PromoResult>;
}

/** Test-only code. It never exists in a production channel build. */
export const TEST_PROMO_CODE = "1";

const offlineMessage =
  "Couldn't verify this code right now. Try again later, or contact support.";

const testPromoService: PromoService = {
  id: "test",
  available: TEST_FEATURES,
  redeem: async (raw) => {
    if (!TEST_FEATURES) return { ok: false, message: offlineMessage };
    const code = raw.trim();
    if (code !== TEST_PROMO_CODE) {
      return { ok: false, message: "That code is not valid in this test build." };
    }
    return {
      ok: true,
      message: "Test code accepted. This is not a paid purchase.",
      entitlement: promoEntitlement(code),
    };
  },
};

const supabasePromoService: PromoService = {
  id: "supabase",
  available: true,
  redeem: async (raw) => {
    if (!supabase) return { ok: false, message: offlineMessage };
    const code = raw.trim();
    if (!code) return { ok: false, message: "Enter a code." };
    try {
      const integrityToken = await getIntegrityToken("promo");
      const { data, error } = await supabase.functions.invoke("redeem-code", {
        body: { code, integrityToken },
      });
      if (error) {
        // A rejected call carries the real reason (expired, used, wrong
        // account) in the response body. Show it instead of a catch-all.
        const real = await functionErrorMessage(error, data);
        return { ok: false, message: real || offlineMessage };
      }
      const body = (data ?? {}) as {
        ok?: boolean;
        message?: string;
        granted_days?: number;
        expires_at?: string;
      };
      if (body.ok !== true) {
        return { ok: false, message: body.message || "That code is not valid." };
      }
      const expiresAt = body.expires_at ? Date.parse(body.expires_at) : NaN;
      if (!Number.isFinite(expiresAt)) {
        // A grant without a server expiry cannot open Pro on the client.
        return {
          ok: true,
          message: "Code accepted. Your Pro will update after the server confirms it.",
        };
      }
      const days = body.granted_days === 7 ? 7 : 30;
      return {
        ok: true,
        message: body.message || `Code accepted: ${days} days of Pro.`,
        entitlement: {
          source: "promo",
          label: `${days === 7 ? "7-day" : "30-day"} promo code`,
          code,
          at: Date.now(),
          expiresAt,
        },
      };
    } catch {
      return { ok: false, message: offlineMessage };
    }
  },
};

export function promoService(): PromoService {
  if (supabase) return supabasePromoService;
  if (TEST_FEATURES) return testPromoService;
  return { id: "disabled", available: false, redeem: async () => ({ ok: false, message: offlineMessage }) };
}

export function canRedeemCodes(): boolean {
  return promoService().available;
}
