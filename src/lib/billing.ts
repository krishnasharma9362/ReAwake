/**
 * Billing interface for ReWakey Pro.
 *
 * The UI flow is complete: plan choice, consent, purchase call, restore call.
 * The Google Play provider is intentionally not connected. It never pretends a
 * payment happened and never invents a store price.
 *
 * TODO(owner): wire Google Play Billing and a verification server:
 * 1. add a Play Billing library and call it from `googlePlayProvider`;
 * 2. create `rewakey_pro_monthly` and `rewakey_pro_annual` in Play Console;
 * 3. set VERIFY_URL to a server that verifies the purchase token;
 * 4. set buildChannel to "production".
 */

export type BillingPlanId = "monthly" | "annual";

export interface ProPlan {
  id: BillingPlanId;
  productId: string;
  name: string;
  /** Local expected price. The store price wins when the store is live. */
  priceLabel: string;
  /** Per-month equivalent, shown on the yearly card. */
  perMonthLabel?: string;
  savingLabel?: string;
  period: string;
  recurring: boolean;
  trialDays: number;
  blurb: string;
}

/**
 * ₹149 × 12 = ₹1,788. Yearly is ₹1,299, so the saving is ₹489 (about 27%).
 * These labels explain the planned price; they are not a live Play quote.
 */
export const PRO_PLANS: ProPlan[] = [
  {
    id: "monthly",
    productId: "rewakey_pro_monthly",
    name: "Monthly",
    priceLabel: "₹149 / month",
    period: "1 month",
    recurring: true,
    trialDays: 2,
    blurb: "2-day free trial, then ₹149/month. Cancel in Google Play.",
  },
  {
    id: "annual",
    productId: "rewakey_pro_annual",
    name: "Yearly",
    priceLabel: "₹1,299 / year",
    perMonthLabel: "₹108 / month",
    savingLabel: "Save ₹489 · 27% off",
    period: "12 months",
    recurring: true,
    trialDays: 0,
    blurb: "Best value for a full year.",
  },
];

/** The old lifetime placeholder was removed from the UI and product list. */
export const LEGACY_LIFETIME_NOTE =
  "A legacy restuder_pro_lifetime placeholder existed in the old build. It had no store product and is no longer sold or shown.";

/** Server endpoint that verifies a purchase token. Empty = not configured. */
export const VERIFY_URL = "";

export type BillingAvailability =
  | { state: "ready"; provider: "googlePlay" }
  | { state: "unconfigured"; reason: string; missing: string[] };

export interface StoreProduct {
  planId: BillingPlanId;
  productId: string;
  price: string;
  currency: string;
  period: string;
  trialDays: number;
}

export interface BillingProvider {
  id: "googlePlay";
  available: () => BillingAvailability;
  loadProducts: () => Promise<StoreProduct[]>;
  purchase: (planId: BillingPlanId) => Promise<PurchaseOutcome>;
  restore: () => Promise<PurchaseOutcome>;
}

/** The screen depends on this interface only. */
export type BillingService = BillingProvider;

export type PurchaseOutcome =
  | { status: "verified"; planId: BillingPlanId; message: string }
  | { status: "pending"; message: string }
  | { status: "cancelled"; message: string }
  | { status: "failed"; message: string }
  | { status: "unconfigured"; message: string; missing: string[] };

const MISSING = [
  "A Play Billing library in the Android build",
  "Play Console products rewakey_pro_monthly and rewakey_pro_annual",
  "A licence test account for test purchases",
  "A purchase verification endpoint (VERIFY_URL)",
];

export const googlePlayProvider: BillingProvider = {
  id: "googlePlay",
  available: () => ({
    state: "unconfigured",
    reason: "Google Play Billing is not connected in this build. No payment can be taken.",
    missing: MISSING,
  }),
  loadProducts: async () => [],
  purchase: async () => ({
    status: "unconfigured",
    message: "Google Play checkout is not configured. No payment was taken.",
    missing: MISSING,
  }),
  restore: async () => ({
    status: "unconfigured",
    message: "There is no store connection to restore from in this build.",
    missing: MISSING,
  }),
};

export function billingProvider(): BillingService {
  return googlePlayProvider;
}

export function planById(id: BillingPlanId): ProPlan {
  return PRO_PLANS.find((plan) => plan.id === id) ?? PRO_PLANS[0];
}

export const PURCHASE_TERMS: string[] = [
  "Google Play charges the payment after checkout.",
  "Monthly has a 2-day free trial. Google Play charges ₹149 after the trial.",
  "Yearly has no free trial. Google Play charges ₹1,299 at checkout.",
  "A subscription renews until you cancel in Google Play.",
  "Cancel at least 24 hours before the period ends.",
  "Pro is a digital feature for this store account.",
];

export const PREVIEW_PRICE_LABEL = "Planned price · store confirms";
