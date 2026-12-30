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

type Admin = SupabaseClient;

/* Server-side rate limit. Every call is recorded in rate_events. */
async function rateLimit(
  admin: Admin,
  bucket: string,
  key: string,
  max: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const since = new Date(Date.now() - windowSeconds * 1000).toISOString();
  const { data, error } = await admin
    .from("rate_events")
    .select("created_at")
    .eq("bucket", bucket)
    .eq("key", key)
    .gte("created_at", since)
    .order("created_at", { ascending: true });
  if (error) return { allowed: false, retryAfterSeconds: 60 };
  const rows = (data ?? []) as { created_at?: string }[];
  if (rows.length >= max) {
    const oldest = Date.parse(String(rows[0]?.created_at ?? "")) || Date.now();
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowSeconds * 1000 - Date.now()) / 1000));
    return { allowed: false, retryAfterSeconds };
  }
  const { error: insertError } = await admin.from("rate_events").insert({ bucket, key });
  if (insertError) return { allowed: false, retryAfterSeconds: 60 };
  return { allowed: true, retryAfterSeconds: 0 };
}

/* Play Integrity check. Enforced only when PLAY_INTEGRITY_ENFORCE=1. */
function base64Url(data: Uint8Array | string): string {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function googleAccessToken(serviceAccountJson: string): Promise<string | null> {
  try {
    const sa = JSON.parse(serviceAccountJson) as { client_email?: string; private_key?: string; token_uri?: string };
    if (!sa.client_email || !sa.private_key) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    const tokenUri = sa.token_uri ?? "https://oauth2.googleapis.com/token";
    const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
    const claim = base64Url(JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/playintegrity",
      aud: tokenUri,
      iat: nowSec,
      exp: nowSec + 3600,
    }));
    const pem = sa.private_key.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "");
    const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    const key = await crypto.subtle.importKey(
      "pkcs8",
      der,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claim}`));
    const assertion = `${header}.${claim}.${base64Url(new Uint8Array(sig))}`;
    const res = await fetch(tokenUri, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string };
    return data.access_token ?? null;
  } catch {
    return null;
  }
}

interface IntegrityResult {
  verdict: "valid" | "invalid" | "not_configured" | "token_missing";
  enforced: boolean;
}

async function checkIntegrity(token: string | null, _action: string): Promise<IntegrityResult> {
  const enforce = Deno.env.get("PLAY_INTEGRITY_ENFORCE") === "1";
  const serviceAccount = Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON") ?? "";
  const packageName = Deno.env.get("PLAY_INTEGRITY_PACKAGE_NAME") ?? "";
  if (!serviceAccount || !packageName) return { verdict: "not_configured", enforced: enforce };
  if (!token) return { verdict: "token_missing", enforced: enforce };
  try {
    const accessToken = await googleAccessToken(serviceAccount);
    if (!accessToken) return { verdict: "invalid", enforced: enforce };
    const res = await fetch(
      `https://playintegrity.googleapis.com/v1/${encodeURIComponent(packageName)}:decodeIntegrityToken`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ integrityToken: token }),
      },
    );
    if (!res.ok) return { verdict: "invalid", enforced: enforce };
    const decoded = (await res.json()) as {
      tokenPayloadExternal?: {
        requestDetails?: { requestPackageName?: string; timestampMillis?: string };
        appIntegrity?: { appRecognitionVerdict?: string };
        deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
      };
    };
    const payload = decoded.tokenPayloadExternal;
    const when = Number(payload?.requestDetails?.timestampMillis ?? 0);
    const fresh = when > 0 && Math.abs(Date.now() - when) < 10 * 60 * 1000;
    const packageOk = payload?.requestDetails?.requestPackageName === packageName;
    const appOk = payload?.appIntegrity?.appRecognitionVerdict === "PLAY_RECOGNIZED";
    const deviceOk = (payload?.deviceIntegrity?.deviceRecognitionVerdict ?? []).includes("MEETS_DEVICE_INTEGRITY");
    return { verdict: fresh && packageOk && appOk && deviceOk ? "valid" : "invalid", enforced: enforce };
  } catch {
    return { verdict: "invalid", enforced: enforce };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, status: "rejected", message: "Sign in before you claim a code." }, 401);

  let body: { code?: string; alarmCompleted?: boolean; integrityToken?: string } = {};
  try { body = await req.json(); } catch { body = {}; }

  const admin = adminClient();
  const integrityToken = typeof body.integrityToken === "string" && body.integrityToken.length > 0
    ? body.integrityToken.slice(0, 20000)
    : null;

  // A completed alarm can qualify a referral saved earlier.
  if (body.alarmCompleted === true) {
    const alarmLimit = await rateLimit(admin, "referral_alarm", caller.userId, 60, 3600);
    if (!alarmLimit.allowed) {
      return json({ ok: false, status: "rejected", message: "Too many checks. Try again later." }, 429);
    }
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

  const claimLimit = await rateLimit(admin, "referral_claim", caller.userId, 10, 3600);
  if (!claimLimit.allowed) {
    return json({ ok: false, status: "rejected", message: "Too many code attempts. Try again in an hour." }, 429);
  }

  const integrity = await checkIntegrity(integrityToken, "referral");
  if (integrity.enforced && integrity.verdict !== "valid") {
    return json({ ok: false, status: "rejected", message: "This device could not be verified. Update the app from Google Play and try again." }, 403);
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
