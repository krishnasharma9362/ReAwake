import { supabase } from "../lib/supabase";
import type { Entitlement, MissionId } from "../types";

/**
 * Small, typed helpers over the owner's Supabase schema.
 *
 * The client never computes a paid entitlement, a promo grant or a referral
 * reward. It reads server rows and calls Edge Functions. RLS must allow a user
 * to read only their own rows.
 */

async function userId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export interface EntitlementRow {
  source?: string | null;
  plan?: string | null;
  status?: string | null;
  expires_at?: string | null;
  starts_at?: string | null;
}

function sourceOf(value: string | null | undefined): Entitlement["source"] {
  if (value === "play") return "purchase";
  if (value === "promo") return "promo";
  if (value === "referral") return "promo";
  if (value === "manual") return "promo";
  if (value === "purchase" || value === "test") return value;
  return "promo";
}

function labelFor(source: string | null | undefined, plan: string | null | undefined): string {
  if (source === "play") return "Google Play purchase";
  if (source === "referral") return "Referral reward";
  if (source === "manual") return "Manual grant";
  if (plan) return `ReWakey Pro · ${plan}`;
  return "ReWakey Pro";
}

/** Read the active Pro row for the signed-in user, if one exists. */
export async function fetchMyEntitlement(): Promise<Entitlement | null | undefined> {
  if (!supabase) return undefined;
  const id = await userId();
  if (!id) return null;
  const { data, error } = await supabase
    .from("entitlements")
    .select("source,plan,status,starts_at,expires_at")
    .eq("user_id", id);
  if (error) return undefined;
  const now = Date.now();
  const active = ((data ?? []) as EntitlementRow[])
    .filter((row) => (row.status == null || row.status === "active"))
    .map((row) => {
      const expiresAt = row.expires_at ? Date.parse(row.expires_at) : NaN;
      return {
        source: sourceOf(row.source),
        label: labelFor(row.source, row.plan),
        planId: row.plan || undefined,
        at: row.starts_at ? Date.parse(row.starts_at) : undefined,
        expiresAt: Number.isFinite(expiresAt) ? expiresAt : undefined,
      } satisfies Entitlement;
    })
    .filter((row) => row.expiresAt === undefined || row.expiresAt > now)
    .sort((a, b) => (b.expiresAt ?? Number.MAX_SAFE_INTEGER) - (a.expiresAt ?? Number.MAX_SAFE_INTEGER));
  return active[0] ?? null;
}

export interface WakeEventInput {
  alarmId?: string;
  missions: MissionId[];
  snoozes: number;
  missionSeconds?: number;
  at?: number;
  success?: boolean;
}

/**
 * Store the raw wake event. Score is not sent as trusted truth: the server
 * view can calculate it from these recorded fields.
 *
 * Live wake_events columns:
 * user_id uuid, alarm_id text, scheduled_at timestamptz (NOT NULL),
 * dismissed_at timestamptz, mission text, snoozes integer, success boolean.
 */
export async function submitWakeEvent(input: WakeEventInput): Promise<boolean> {
  if (!supabase) return false;
  const id = await userId();
  if (!id) return false;
  const now = new Date();
  const scheduled = new Date(input.at ?? Date.now());
  const { error } = await supabase.from("wake_events").insert({
    user_id: id,
    alarm_id: input.alarmId ?? null,
    scheduled_at: scheduled.toISOString(),
    dismissed_at: now.toISOString(),
    mission: input.missions.join(","),
    snoozes: Math.max(0, Math.round(input.snoozes)),
    success: input.success !== false,
  });
  return !error;
}

export interface RankingRow {
  user_id?: string;
  id?: string;
  display_name?: string | null;
  name?: string | null;
  avatar_url?: string | null;
  score?: number | null;
  total?: number | null;
  points?: number | null;
  rank?: number | null;
  period?: string | null;
  period_key?: string | null;
}

/**
 * Read the leaderboard view. The view name and columns are documented in
 * docs/backend-contracts.md. `leaderboard` is tried first, then
 * `leaderboard_scores`, so a name change does not break the screen.
 */
export async function fetchServerRankingRows(): Promise<RankingRow[] | null> {
  if (!supabase) return null;
  const first = await supabase.from("leaderboard").select("*").limit(500);
  if (!first.error) return (first.data ?? []) as RankingRow[];
  const second = await supabase.from("leaderboard_scores").select("*").limit(500);
  if (second.error) return null;
  return (second.data ?? []) as RankingRow[];
}

export interface DeleteAccountResult {
  ok: boolean;
  message: string;
}

/**
 * Calls the delete-account Edge Function. The function must verify the caller,
 * delete their server rows, and then delete the auth user with the service key.
 *
 * Contract: POST /functions/v1/delete-account with the user's access token.
 * Success: { ok: true }. Failure: { ok: false, message }.
 */
export async function deleteMyAccount(): Promise<DeleteAccountResult> {
  if (!supabase) {
    return { ok: false, message: "Account deletion is not connected in this build." };
  }
  const { data, error } = await supabase.functions.invoke("delete-account", {
    body: { confirm: "DELETE" },
  });
  if (error) {
    return {
      ok: false,
      message: "The delete-account function is not ready. Contact support and we will remove the account.",
    };
  }
  const body = (data ?? {}) as { ok?: boolean; message?: string };
  if (body.ok === true) return { ok: true, message: "Your account and server data were deleted." };
  return {
    ok: false,
    message: body.message || "The server could not delete the account. Contact support.",
  };
}
