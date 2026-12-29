// Edge Function: referral-qualify
// Self-contained: paste this whole file into the Supabase Edge Function
// editor for "referral-qualify". It has no other file imports.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/* Shared Supabase helpers, inlined so this file is self-contained. */

function adminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !key) throw new Error("Supabase service role is not configured.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function callerClient(req: Request): Promise<{ client: SupabaseClient; userId: string } | null> {
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const client = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    { global: { headers: { Authorization: `Bearer ${token}` } } },
  );
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { client, userId: data.user.id };
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const REWARD_DAYS = 7;

async function hasCompletedAlarm(admin: ReturnType<typeof adminClient>, userId: string): Promise<boolean> {
  const { data, error } = await admin
    .from("wake_events")
    .select("id")
    .eq("user_id", userId)
    .eq("success", true)
    .limit(1);
  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

async function grantReferralReward(
  admin: ReturnType<typeof adminClient>,
  referrerId: string,
  refereeId: string,
): Promise<{ ok: boolean; message?: string; expiresAt?: string }> {
  const now = Date.now();
  const baseExpiry = now + REWARD_DAYS * 86400000;
  let maxExisting = 0;
  for (const id of [referrerId, refereeId]) {
    const { data, error } = await admin.from("entitlements").select("expires_at").eq("user_id", id);
    if (error) return { ok: false, message: error.message };
    for (const row of data ?? []) {
      const value = row?.expires_at ? Date.parse(String(row.expires_at)) : 0;
      if (Number.isFinite(value) && value > maxExisting) maxExisting = value;
    }
  }
  const expiresAt = new Date(Math.max(baseExpiry, maxExisting || baseExpiry)).toISOString();
  const nowIso = new Date(now).toISOString();
  for (const id of [referrerId, refereeId]) {
    const { error } = await admin.from("entitlements").insert({
      user_id: id,
      source: "referral",
      plan: "pro",
      status: "active",
      starts_at: nowIso,
      expires_at: expiresAt,
    });
    if (error) return { ok: false, message: error.message };
  }
  return { ok: true, expiresAt };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, status: "rejected", message: "Sign in before you claim a code." }, 401);

  let body: { code?: string; alarmCompleted?: boolean } = {};
  try { body = await req.json(); } catch { body = {}; }

  const admin = adminClient();

  // A completed alarm can qualify a referral saved earlier.
  if (body.alarmCompleted === true) {
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("id,referred_by")
      .eq("id", caller.userId)
      .maybeSingle();
    if (profileError) return json({ ok: false, status: "rejected", message: profileError.message }, 500);
    if (!profile?.referred_by) {
      return json({ ok: true, status: "none", message: "No referral is pending for this account." });
    }
    const referrerId = String(profile.referred_by);
    const { data: referral, error: referralError } = await admin
      .from("referrals")
      .select("*")
      .eq("referee_id", caller.userId)
      .maybeSingle();
    if (referralError) return json({ ok: false, status: "rejected", message: referralError.message }, 500);
    if (!referral) {
      return json({ ok: true, status: "qualified", message: "Referral already handled." });
    }
    if (referral.status === "rewarded" || referral.status === "qualified") {
      return json({ ok: true, status: "qualified", message: "Referral already handled." });
    }
    if (referral.status !== "pending") {
      return json({ ok: true, status: referral.status, message: "Referral already handled." });
    }
    const completed = await hasCompletedAlarm(admin, caller.userId);
    if (!completed) {
      return json({ ok: true, status: "pending", message: "The reward is added after your first alarm." });
    }
    const reward = await grantReferralReward(admin, referrerId, caller.userId);
    if (!reward.ok) return json({ ok: false, status: "rejected", message: reward.message ?? "Could not grant reward." }, 500);
    const nowIso = new Date().toISOString();
    const { error: updateError } = await admin
      .from("referrals")
      .update({ status: "rewarded", qualified_at: nowIso, rewarded_at: nowIso })
      .eq("id", referral.id);
    if (updateError) return json({ ok: false, status: "rejected", message: updateError.message }, 500);
    return json({ ok: true, status: "qualified", message: "Referral qualified. Pro added to both accounts." });
  }

  const code = String(body.code ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{4,20}$/.test(code)) {
    return json({ ok: false, status: "rejected", message: "Enter a valid ReWakey code." });
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id,referred_by")
    .eq("id", caller.userId)
    .maybeSingle();
  if (profileError) return json({ ok: false, status: "rejected", message: profileError.message }, 500);
  if (profile?.referred_by) {
    return json({ ok: false, status: "rejected", message: "This account already used a referral code." });
  }

  const { data: referrer, error: referrerError } = await admin
    .from("profiles")
    .select("id")
    .eq("referral_code", code)
    .maybeSingle();
  if (referrerError) return json({ ok: false, status: "rejected", message: referrerError.message }, 500);
  if (!referrer) return json({ ok: false, status: "rejected", message: "That code was not found." });
  if (referrer.id === caller.userId) {
    return json({ ok: false, status: "rejected", message: "You cannot use your own code." });
  }

  const { data: existingReferral, error: existingError } = await admin
    .from("referrals")
    .select("id,status")
    .eq("referee_id", caller.userId)
    .maybeSingle();
  if (existingError) return json({ ok: false, status: "rejected", message: existingError.message }, 500);
  if (existingReferral) {
    return json({ ok: false, status: "rejected", message: "This account already used a referral code." });
  }

  const completed = await hasCompletedAlarm(admin, caller.userId);

  const { data: referral, error: insertError } = await admin
    .from("referrals")
    .insert({
      referrer_id: referrer.id,
      referee_id: caller.userId,
      status: completed ? "pending" : "pending",
    })
    .select()
    .single();
  if (insertError) return json({ ok: false, status: "rejected", message: insertError.message }, 500);

  const { error: profileUpdateError } = await admin
    .from("profiles")
    .update({ referred_by: referrer.id })
    .eq("id", caller.userId)
    .is("referred_by", null);
  if (profileUpdateError) return json({ ok: false, status: "rejected", message: profileUpdateError.message }, 500);

  if (completed) {
    const reward = await grantReferralReward(admin, referrer.id, caller.userId);
    if (!reward.ok) return json({ ok: false, status: "rejected", message: reward.message ?? "Could not grant reward." }, 500);
    const nowIso = new Date().toISOString();
    const { error: updateError } = await admin
      .from("referrals")
      .update({ status: "rewarded", qualified_at: nowIso, rewarded_at: nowIso })
      .eq("id", referral.id);
    if (updateError) return json({ ok: false, status: "rejected", message: updateError.message }, 500);
    return json({ ok: true, status: "qualified", message: "Referral qualified. Pro added to both accounts." });
  }

  return json({ ok: true, status: "pending", message: "Code saved. The reward is added after your first alarm." });
});
