import { TEST_FEATURES } from "../lib/testChannels";
import { promoEntitlement } from "../lib/entitlements";
import type { Entitlement } from "../types";

/**
 * Promo codes are a client interface only in this build.
 *
 * TODO(owner): replace `mockPromoService` with a server call. The server must
 * check expiry, usage limits, one-time use, plan scope, revocation and abuse.
 * A promo secret must never ship inside the app.
 */
export interface PromoResult {
  ok: boolean;
  message: string;
  entitlement?: Entitlement;
}

export interface PromoService {
  id: "mock" | "server";
  available: boolean;
  redeem(code: string): Promise<PromoResult>;
}

/** Test-only code. It never exists in a production channel build. */
export const TEST_PROMO_CODE = "1";

export const mockPromoService: PromoService = {
  id: "mock",
  available: TEST_FEATURES,
  redeem: async (raw) => {
    if (!TEST_FEATURES) {
      return { ok: false, message: "Promo codes are not connected in this build." };
    }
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

export function promoService(): PromoService {
  return mockPromoService;
}
