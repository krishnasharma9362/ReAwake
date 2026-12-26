import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState } from "react-native";

import { SUPABASE_ANON_KEY, SUPABASE_CONFIGURED, SUPABASE_URL } from "../config";

/**
 * One Supabase client for the whole app.
 *
 * When the URL or anon key is empty, `supabase` is null and every caller must
 * use its local/guest path. Importing this file must never crash the app.
 *
 * The anon key is a public client key. The service-role key never goes in the
 * app, a commit, or an Expo extra value.
 */
export const supabase: SupabaseClient | null = SUPABASE_CONFIGURED
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: "pkce",
      },
    })
  : null;

let refreshStarted = false;

/** Keep the session fresh only while the app is in the foreground. */
export function startSupabaseAutoRefresh(): () => void {
  if (!supabase || refreshStarted) return () => undefined;
  refreshStarted = true;
  supabase.auth.startAutoRefresh();
  const sub = AppState.addEventListener("change", (state) => {
    if (!supabase) return;
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
  return () => {
    refreshStarted = false;
    sub.remove();
    supabase.auth.stopAutoRefresh();
  };
}
