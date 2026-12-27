import type { Session, User } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { AUTH_REDIRECT_URL, SUPABASE_CONFIGURED } from "../config";
import { supabase } from "../lib/supabase";
import type { Account } from "../types";

/**
 * Google is the only real sign-in provider. Email and phone OTP are not
 * implemented. Apple sign-in was cancelled by the owner and is fully removed.
 *
 * When Supabase is not configured, sign-in returns `unavailable` and the user
 * can continue as a guest. No fake account is created.
 */
export type AuthProvider = "google";

export interface AuthResult {
  status: "success" | "unavailable" | "cancelled" | "failed";
  message: string;
  account?: Account;
}

export interface AuthService {
  id: "supabase" | "unconfigured";
  configured: boolean;
  signInWith(provider: AuthProvider): Promise<AuthResult>;
  signOut(): Promise<void>;
  currentAccount(): Promise<Account | null>;
  onAccountChange(
    listener: (account: Account | null, event: "signed_in" | "signed_out") => void,
  ): () => void;
}

export const NOT_CONFIGURED_MESSAGE =
  "Google sign-in is not configured in this build. The owner must fill app.json expo.extra.supabaseAnonKey. Your alarms still work without an account.";

export interface ProfileRow {
  display_name?: string | null;
  avatar_url?: string | null;
  email?: string | null;
  referral_code?: string | null;
  referred_by?: string | null;
}

/** Read the public profile row. RLS allows only the signed-in user's row. */
export async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name,avatar_url,email,referral_code,referred_by")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return data as ProfileRow;
}

function nameFrom(user: User, profile: ProfileRow | null): string {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fromMeta =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    "";
  const email = profile?.email ?? user.email ?? "";
  return (
    profile?.display_name?.trim() ||
    fromMeta.trim() ||
    email.split("@")[0] ||
    "ReWakey user"
  );
}

export async function accountFromSession(session: Session): Promise<Account> {
  const user = session.user;
  const profile = await fetchProfile(user.id);
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const avatar =
    profile?.avatar_url ||
    (typeof meta.avatar_url === "string" ? meta.avatar_url : undefined) ||
    (typeof meta.picture === "string" ? meta.picture : undefined);
  const email = profile?.email || user.email || "";
  return {
    id: user.id,
    name: nameFrom(user, profile),
    email,
    method: "google",
    avatarUrl: avatar || undefined,
    referralCode: profile?.referral_code || undefined,
    at: Date.now(),
    preview: false,
  };
}

/** Exchange a PKCE code or parse an implicit-flow session from a deep link. */
async function sessionFromUrl(url: string): Promise<Account | null> {
  if (!supabase) return null;
  const parsed = Linking.parse(url);
  const code = typeof parsed.queryParams?.code === "string" ? parsed.queryParams.code : null;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return null;
  } else {
    const hash = url.includes("#") ? url.slice(url.indexOf("#") + 1) : "";
    const params = new URLSearchParams(hash);
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");
    if (access_token && refresh_token) {
      const { error } = await supabase.auth.setSession({ access_token, refresh_token });
      if (error) return null;
    }
  }
  const { data } = await supabase.auth.getSession();
  return data.session ? accountFromSession(data.session) : null;
}

let lastHandledUrl = "";
let pendingCallback: Promise<Account | null> | null = null;

/**
 * Complete the deep-link callback once. Both the browser result and the
 * Linking listener may deliver the same URL, so the second call reuses the
 * first result and does not exchange the code twice.
 */
export function completeOAuthCallback(url: string): Promise<Account | null> {
  if (lastHandledUrl === url && pendingCallback) return pendingCallback;
  lastHandledUrl = url;
  pendingCallback = sessionFromUrl(url).catch(() => null);
  return pendingCallback;
}

const supabaseAuthService: AuthService = {
  id: "supabase",
  configured: true,
  signInWith: async () => {
    if (!supabase) {
      return { status: "unavailable", message: NOT_CONFIGURED_MESSAGE };
    }
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: AUTH_REDIRECT_URL,
          skipBrowserRedirect: true,
          queryParams: { prompt: "select_account" },
        },
      });
      if (error || !data.url) {
        return {
          status: "failed",
          message: error?.message || "Google sign-in could not start. Try again.",
        };
      }
      const result = await WebBrowser.openAuthSessionAsync(data.url, AUTH_REDIRECT_URL);
      if (result.type !== "success" || !result.url) {
        return { status: "cancelled", message: "Sign-in was closed. Try again or use the test code in debug builds." };
      }
      const account = await completeOAuthCallback(result.url);
      if (!account) {
        return {
          status: "failed",
          message: "Sign-in did not finish. Check the redirect URL in Supabase, then try again.",
        };
      }
      return { status: "success", message: "Signed in with Google.", account };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.error("ReWakey Google sign-in failed:", error);
      return {
        status: "failed",
        message: `Google sign-in could not start: ${detail}`,
      };
    }
  },
  signOut: async () => {
    if (supabase) await supabase.auth.signOut();
  },
  currentAccount: async () => {
    if (!supabase) return null;
    const { data } = await supabase.auth.getSession();
    return data.session ? accountFromSession(data.session) : null;
  },
  onAccountChange: (listener) => {
    if (!supabase) return () => undefined;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        if (event === "SIGNED_OUT") listener(null, "signed_out");
        return;
      }
      void accountFromSession(session)
        .then((account) => listener(account, "signed_in"))
        .catch(() => undefined);
    });
    return () => data.subscription.unsubscribe();
  },
};

const unconfiguredAuthService: AuthService = {
  id: "unconfigured",
  configured: false,
  signInWith: async () => ({ status: "unavailable", message: NOT_CONFIGURED_MESSAGE }),
  signOut: async () => undefined,
  currentAccount: async () => null,
  onAccountChange: () => () => undefined,
};

/** Test account for debug/internal builds only. No server writes. */
export function isDebugBuild(): boolean {
  return typeof __DEV__ !== "undefined" ? __DEV__ : false;
}

export function createTestAccount(): Account {
  return {
    id: "test-local",
    name: "TEST",
    email: "",
    method: "test",
    preview: true,
    at: Date.now(),
  };
}

/** One switch point for the live service. Empty config always means guest. */
export function authService(): AuthService {
  return SUPABASE_CONFIGURED ? supabaseAuthService : unconfiguredAuthService;
}

/** Update the signed-in user's own display name. RLS must allow own updates. */
export async function updateDisplayName(userId: string, name: string): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: name.trim() })
    .eq("id", userId);
  return !error;
}
