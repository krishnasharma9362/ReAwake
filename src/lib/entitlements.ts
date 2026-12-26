import type { Entitlement, Settings } from "../types";
import { PROMO_API_URL, TEST_FEATURES } from "./testChannels";

/**
 * One entitlement manager. Every Pro gate reads `isPro`, so a free user, a
 * developer test unlock, a promotional code and a real store purchase all
 * follow the same path.
 *
 * The four sources stay separate on purpose:
 * - free     no Pro
 * - test     developer testing on this device only
 * - promo    a code that was validated by a provider
 * - purchase a verified store transaction
 */

export const FREE_ENTITLEMENT: Entitlement = { source: "free" };

/** Storage-safe copy of an entitlement, so a bad save cannot break the app. */
export function normalizeEntitlement(raw: unknown): Entitlement {
  if (!raw || typeof raw !== "object") return FREE_ENTITLEMENT;
  const value = raw as Partial<Entitlement>;
  const source = value.source;
  if (source !== "test" && source !== "promo" && source !== "purchase") {
    return FREE_ENTITLEMENT;
  }
  return {
    source,
    label: typeof value.label === "string" ? value.label : undefined,
    code: typeof value.code === "string" ? value.code : undefined,
    planId: typeof value.planId === "string" ? value.planId : undefined,
    at: typeof value.at === "number" ? value.at : undefined,
    expiresAt: typeof value.expiresAt === "number" ? value.expiresAt : undefined,
  };
}

/** A cached Pro row stops working as soon as its expiry has passed. */
export function isEntitlementActive(entitlement: Entitlement, now = Date.now()): boolean {
  if (entitlement.source === "free") return false;
  return entitlement.expiresAt === undefined || entitlement.expiresAt > now;
}

/** Read the entitlement from a settings block, including an old `pro` save. */
export function entitlementOf(settings: Pick<Settings, "entitlement" | "pro">): Entitlement {
  if (settings.entitlement && settings.entitlement.source !== "free") {
    return isEntitlementActive(settings.entitlement) ? settings.entitlement : FREE_ENTITLEMENT;
  }
  // An old save only had a boolean. It was a test unlock, never a purchase.
  if (settings.pro === true) {
    return { source: "test", label: "Legacy test unlock" };
  }
  return FREE_ENTITLEMENT;
}


export function isProSettings(settings: Pick<Settings, "entitlement" | "pro">): boolean {
  return entitlementOf(settings).source !== "free";
}

/** The settings patch that applies an entitlement. One write, one truth. */
export function withEntitlement(entitlement: Entitlement): Partial<Settings> {
  const clean = normalizeEntitlement(entitlement);
  return { entitlement: clean, pro: isEntitlementActive(clean) };
}

export function testEntitlement(): Entitlement {
  return { source: "test", label: "Developer test unlock", at: Date.now() };
}

export function promoEntitlement(code: string): Entitlement {
  return { source: "promo", label: "Test promotional code", code, at: Date.now() };
}

export function purchaseEntitlement(planId: string): Entitlement {
  return { source: "purchase", label: "Google Play purchase", planId, at: Date.now() };
}

export interface RedemptionResult {
  ok: boolean;
  message: string;
  entitlement?: Entitlement;
}

export interface RedemptionProvider {
  id: string;
  redeem: (code: string) => Promise<RedemptionResult>;
}

/** The code that works in the test channel only. It is never used in production. */
export const TEST_REDEEM_CODE = "1";

/**
 * Test provider. This is deliberately not a production code list: it accepts
 * exactly one code, exists only when TEST_FEATURES is true, and grants a test
 * promotional entitlement, not a purchased one.
 */
export function testRedemptionProvider(): RedemptionProvider | null {
  if (!TEST_FEATURES) return null;
  return {
    id: "test",
    redeem: async (code: string) => {
      const clean = code.trim();
      if (clean === TEST_REDEEM_CODE) {
        return {
          ok: true,
          message: "Pro unlocked — test promotional code",
          entitlement: promoEntitlement(clean),
        };
      }
      return { ok: false, message: "That code is not valid. In this test build the code is 1." };
    },
  };
}

/**
 * Backend provider. A real promotional campaign needs server-side checks for
 * validity, expiry, usage limits, one-time use, product scope, revocation and
 * abuse control. The app only sends the code and trusts a signed, explicit
 * answer. No promotional secret is stored in the app.
 */
export function backendRedemptionProvider(): RedemptionProvider | null {
  if (!PROMO_API_URL) return null;
  return {
    id: "backend",
    redeem: async (code: string) => {
      try {
        const response = await fetch(PROMO_API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: code.trim() }),
        });
        const body = (await response.json()) as {
          ok?: boolean;
          message?: string;
          label?: string;
          planId?: string;
        };
        if (response.ok && body.ok === true) {
          return {
            ok: true,
            message: body.message ?? "Promo code accepted",
            entitlement: {
              source: "promo",
              label: body.label ?? "Promotional code",
              code: code.trim(),
              planId: body.planId,
              at: Date.now(),
            },
          };
        }
        return { ok: false, message: body.message ?? "That code could not be redeemed." };
      } catch {
        return { ok: false, message: "Could not reach the code service. Check your connection." };
      }
    },
  };
}

/** The provider order: a validated backend first, then the test code. */
export function redemptionProvider(): RedemptionProvider | null {
  return backendRedemptionProvider() ?? testRedemptionProvider();
}

/** True when the Pro page should show the code box at all. */
export function canRedeemCodes(): boolean {
  return redemptionProvider() !== null;
}
