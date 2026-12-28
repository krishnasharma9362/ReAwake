import type { Settings, ThemeId, ThemeVariant } from "../types";
import { buildTheme, THEME_DEFS, type Theme } from "../theme";
import { isProSettings } from "./entitlements";
import { TEST_FEATURES } from "./testChannels";

/**
 * One place that decides who has Pro. Every premium gate calls `isPro`, and
 * that reads the central entitlement, so a test unlock, a promotional code and
 * a real purchase all behave the same way.
 */
export function isPro(settings: Pick<Settings, "pro" | "entitlement">): boolean {
  return isProSettings(settings);
}

/**
 * True only when a store billing system is connected. The architecture exists
 * in `billing.ts`, but no Play Billing library or product is configured in
 * this build, so the Pro screen must say that and never claim a payment.
 */
export const BILLING_CONNECTED = false;

/** Where the Pro flag comes from in this build. Shown on the Pro screen. */
export const PRO_SOURCE = "local entitlement";

/**
 * The developer unlock and the test code exist in the test channel only.
 * A production build sets expo.extra.buildChannel to "production" in app.json
 * and this becomes false, so neither is in the app at all.
 */
export const TEST_UNLOCK_ENABLED = TEST_FEATURES;

/** Themes that need Pro. Daylight and Nightfall stay free. */
export const PRO_THEMES: ThemeId[] = ["ember", "aurora", "lagoon"];

export function themeLocked(id: ThemeId, pro: boolean): boolean {
  return !pro && PRO_THEMES.includes(id);
}

/** The theme that actually applies, so a locked pick never takes effect. */
export function effectiveTheme(id: ThemeId, pro: boolean): ThemeId {
  if (themeLocked(id, pro)) return "dark";
  return THEME_DEFS.some((theme) => theme.id === id) ? id : "dark";
}

/**
 * One place that turns the saved choice into colours. A free theme follows the
 * phone day/night setting when the user asked for it. A Pro theme keeps the
 * variant the user picked.
 */
export function resolveTheme(
  settings: Pick<Settings, "theme" | "themeVariant" | "themeFollowSystem">,
  pro: boolean,
  systemDark: boolean,
): Theme {
  const id = effectiveTheme(settings.theme, pro);
  if (id === "light" || id === "dark") {
    const follow = settings.themeFollowSystem;
    const variant: ThemeVariant = follow ? (systemDark ? "dark" : "light") : id === "light" ? "light" : "dark";
    return buildTheme(id, variant);
  }
  const variant: ThemeVariant = ["light", "dark", "mixed"].includes(settings.themeVariant)
    ? settings.themeVariant
    : "dark";
  return buildTheme(id, variant);
}

export interface ProFeature {
  id: "wakeCheck";
  title: string;
  what: string;
  why: string;
}

/** Wake-up Check is the premium feature. The copy explains it before the ask. */
export const WAKE_CHECK_FEATURE: ProFeature = {
  id: "wakeCheck",
  title: "Wake-up Check",
  what: "A few minutes after you stop the alarm, a check asks you to type a quote you picked.",
  why: "It catches the case where you turn the alarm off and fall back to sleep. Ordinary alarms, missions and reliability work without Pro.",
};

export function canUseWakeCheck(settings: Settings): boolean {
  return isPro(settings);
}

/**
 * An alarm keeps a check it already has, even after Pro lapses. Only turning
 * the check on needs Pro, so existing alarms never break.
 */
export function showsWakeCheck(alarm: { wakeCheck: boolean }): boolean {
  return alarm.wakeCheck === true;
}
