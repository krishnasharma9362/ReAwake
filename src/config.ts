import appConfig from "../app.json";

/**
 * One place for owner-editable public values.
 *
 * No secret belongs here. The Supabase anon key is a public client key, but
 * the owner still fills it in app.json. Never put a service-role key in the app.
 */
type Extra = {
  supabaseUrl?: string;
  sentryDsn?: string;
  supabaseAnonKey?: string;
  referralBaseUrl?: string;
  buildChannel?: string;
  admob?: {
    androidAppId?: string;
    iosAppId?: string;
    bannerAdUnitId?: string;
    interstitialAdUnitId?: string;
    rewardedAdUnitId?: string;
  };
};

const extra = (appConfig.expo.extra ?? {}) as Extra;

export const SUPPORT_EMAIL = "support.codeado@gmail.com";
export const LEGAL_ENTITY = "Codeado";
export const LEGAL_LOCATION = "Indore, Madhya Pradesh, India";

/** TODO(owner): put the anon/publishable key in app.json expo.extra.supabaseAnonKey. */
export const SUPABASE_URL =
  typeof extra.supabaseUrl === "string" && extra.supabaseUrl.trim()
    ? extra.supabaseUrl.trim()
    : "";
export const SUPABASE_ANON_KEY =
  typeof extra.supabaseAnonKey === "string" ? extra.supabaseAnonKey.trim() : "";

export const SUPABASE_CONFIGURED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/** The app scheme is set in app.json. Keep this exact value in Supabase. */
export const AUTH_REDIRECT_URL = "rewakey://auth/callback";

/** TODO(owner): set a public https link for referral sharing. */
export const REFERRAL_BASE_URL =
  typeof extra.referralBaseUrl === "string" ? extra.referralBaseUrl.trim() : "";

export const ADMOB = extra.admob ?? {};

/**
 * Crash reports. The owner puts a free Sentry project DSN in
 * app.json expo.extra.sentryDsn. When it is empty, crash reporting stays off
 * and the app behaves exactly as before.
 */
export const SENTRY_DSN =
  typeof extra.sentryDsn === "string" ? extra.sentryDsn.trim() : "";
export const CRASH_REPORTING = SENTRY_DSN.length > 0;

/**
 * The local "101" test account. Development builds always allow it. A CI
 * emulator build can turn it on with EXPO_PUBLIC_ALLOW_TEST_LOGIN=1 at bundle
 * time. A normal release build leaves it off.
 */
export const ALLOW_TEST_LOGIN =
  process.env.EXPO_PUBLIC_ALLOW_TEST_LOGIN === "1" ||
  (typeof __DEV__ !== "undefined" && __DEV__);
