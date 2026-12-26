import appConfig from "../../app.json";

declare const __DEV__: boolean | undefined;

type Extra = { buildChannel?: string; promoApiUrl?: string };

const extra = ((appConfig.expo.extra ?? {}) as { extra?: Extra }).extra ?? {};

/**
 * The build channel is set in app.json under expo.extra.buildChannel.
 * A Play Store release build must set it to "production". In that channel the
 * developer unlock and the test redeem code "1" are not present at all.
 */
export const BUILD_CHANNEL: "test" | "production" =
  extra.buildChannel === "production" ? "production" : "test";

/** True in Expo development and in the test channel. False in production. */
export const TEST_FEATURES = (typeof __DEV__ !== "undefined" && __DEV__ === true) || BUILD_CHANNEL === "test";

/**
 * Optional secure promo endpoint. When it is empty, promotional codes beyond
 * the test channel cannot be redeemed, and the app says so. No promotional
 * secret is ever stored in the application.
 */
export const PROMO_API_URL = typeof extra.promoApiUrl === "string" ? extra.promoApiUrl : "";
