/**
 * Billing architecture for ReAwake Pro.
 *
 * The flow is real: products load, a plan is selected, the terms are shown,
 * the purchase is launched, the result is verified server-side, and only a
 * verified purchase unlocks Pro. The Google Play provider is not installed in
 * this build, so every call returns an explicit "not configured" result. It
 * never pretends that a payment happened and it never shows an invented price.
 *
 * To go live you must:
 * 1. Add a Play Billing library to the Android build (for example
 *    react-native-iap) and call it from `googlePlayProvider` below.
 * 2. Create the product ids from PRO_PLANS in Play Console and activate them.
 * 3. Set VERIFY_URL to your server, which checks the purchase token with the
 *    Google Play Developer API before it returns `verified: true`.
 * 4. Set `buildChannel` to "production" in app.json.
 */

export type BillingPlanId = "monthly" | "annual" | "lifetime";

export interface ProPlan {
  id: BillingPlanId;
  /** The Play Console product id. It must match the console exactly. */
  productId: string;
  name: string;
  /** How long one payment covers. */
  period: string;
  /** True for a subscription that renews. */
  recurring: boolean;
  /** Trial days configured in Play Console. 0 means no trial. */
  trialDays: number;
  blurb: string;
}

/**
 * Configured plans. Prices are never written here: the store returns the
 * localised price and the app displays exactly that.
 */
export const PRO_PLANS: ProPlan[] = [
  {
    id: "monthly",
    productId: "restuder_pro_monthly",
    name: "Monthly",
    period: "1 month",
    recurring: true,
    trialDays: 0,
    blurb: "Renews every month. Cancel any time in Google Play.",
  },
  {
    id: "annual",
    productId: "restuder_pro_annual",
    name: "Annual",
    period: "12 months",
    recurring: true,
    trialDays: 0,
    blurb: "Renews every year. The best value for a full year.",
  },
  {
    id: "lifetime",
    productId: "restuder_pro_lifetime",
    name: "Lifetime",
    period: "One time",
    recurring: false,
    trialDays: 0,
    blurb: "One payment. No renewal. Pro stays on this account.",
  },
];

/** Server endpoint that verifies a purchase token. Empty = not configured. */
export const VERIFY_URL = "";

export type BillingAvailability =
  | { state: "ready"; provider: "googlePlay" }
  | { state: "unconfigured"; reason: string; missing: string[] };

export interface StoreProduct {
  planId: BillingPlanId;
  productId: string;
  /** Localised price string from the store, for example "₹99.00". */
  price: string;
  /** ISO currency code from the store. */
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

export type PurchaseOutcome =
  | { status: "verified"; planId: BillingPlanId; message: string }
  | { status: "pending"; message: string }
  | { status: "cancelled"; message: string }
  | { status: "failed"; message: string }
  | { status: "unconfigured"; message: string; missing: string[] };

const MISSING = [
  "A Play Billing library in the Android build",
  "The product ids in Play Console (restuder_pro_monthly, restuder_pro_annual, restuder_pro_lifetime)",
  "An activated licence test account for test purchases",
  "A purchase verification endpoint (VERIFY_URL)",
];

/**
 * The Google Play provider. The calls below are the exact integration points.
 * With no library in the build it reports the configuration that is missing,
 * which is the honest state of this APK.
 */
export const googlePlayProvider: BillingProvider = {
  id: "googlePlay",
  available: () => ({
    state: "unconfigured",
    reason:
      "Google Play Billing is not connected in this build. The plan steps, the terms and the verification step are ready. The checkout opens only after the Play Console products and the verification endpoint are set.",
    missing: MISSING,
  }),
  loadProducts: async () => [],
  purchase: async () => ({
    status: "unconfigured",
    message: "Google Play checkout is not configured in this build. No payment was taken.",
    missing: MISSING,
  }),
  restore: async () => ({
    status: "unconfigured",
    message: "There is no store connection to restore from in this build.",
    missing: MISSING,
  }),
};

export function billingProvider(): BillingProvider {
  return googlePlayProvider;
}

export function planById(id: BillingPlanId): ProPlan {
  return PRO_PLANS.find((plan) => plan.id === id) ?? PRO_PLANS[0];
}

/** What the review page shows before any purchase can start. */
export const PURCHASE_TERMS: string[] = [
  "Payment is charged by Google Play after you confirm in its checkout.",
  "A subscription renews automatically unless you cancel at least 24 hours before the period ends.",
  "You can cancel or manage a subscription in Google Play > Payments and subscriptions.",
  "Pro unlocks every Pro feature on this Google account.",
  "Pro is a digital feature and is not transferable to another store account.",
];

/**
 * Short test product labels. They are shown only while the store returns no
 * product data, and they never carry a price.
 */
export const PREVIEW_PRICE_LABEL = "Price shown by Google Play";
