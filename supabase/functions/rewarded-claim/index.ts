// Edge Function: rewarded-claim
// Self-contained: paste this whole file into the Supabase Edge Function
// editor for "rewarded-claim". It has no other file imports.
//
// Server-authoritative rewarded ad grant.
// Flow: the app shows a rewarded ad. When the ad grants its reward, the app
// calls this function with the signed-in user's token. The server applies a
// cooldown, a daily limit, a 3-day bank cap and Play Integrity (when it is
// configured), then writes the entitlement row itself. The client never
// grants Pro on its own.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

const REWARD_HOURS = 24;
const MAX_BANK_HOURS = 72;
const COOLDOWN_SECONDS = 300;
const DAILY_MAX_CLAIMS = 8;
const DAILY_WINDOW_SECONDS = 86400;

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

function adminClient(): SupabaseClient {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !key) throw new Error("Supabase service role is not configured.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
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
  if (req.method !== "POST") return json({ ok: false, message: "Use POST." }, 405);

  const caller = await callerClient(req);
  if (!caller) {
    return json({ ok: false, message: "Sign in before you claim an ad reward." }, 401);
  }

  let body: { integrityToken?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  const integrityToken = typeof body.integrityToken === "string" && body.integrityToken.length > 0
    ? body.integrityToken.slice(0, 20000)
    : null;

  const admin = adminClient();

  const cooldown = await rateLimit(admin, "rewarded_cooldown", caller.userId, 1, COOLDOWN_SECONDS);
  if (!cooldown.allowed) {
    const minutes = Math.max(1, Math.ceil(cooldown.retryAfterSeconds / 60));
    return json(
      { ok: false, message: `That reward was already claimed. Try again in ${minutes} min.` },
      429,
    );
  }

  const daily = await rateLimit(admin, "rewarded_daily", caller.userId, DAILY_MAX_CLAIMS, DAILY_WINDOW_SECONDS);
  if (!daily.allowed) {
    return json({ ok: false, message: "Daily ad reward limit reached. Try again tomorrow." }, 429);
  }

  const integrity = await checkIntegrity(integrityToken, "rewarded_pro");
  if (integrity.enforced && integrity.verdict !== "valid") {
    return json(
      { ok: false, message: "This device could not be verified. Update the app from Google Play and try again." },
      403,
    );
  }

  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const { data: rows, error: readError } = await admin
    .from("entitlements")
    .select("expires_at,status")
    .eq("user_id", caller.userId);
  if (readError) {
    console.error("rewarded-claim read failed:", readError.message);
    return json({ ok: false, message: "Could not check your current Pro time. Try again." }, 500);
  }
  let currentExpiry = now;
  for (const row of (rows ?? []) as { expires_at?: string | null; status?: string | null }[]) {
    if (row.status && row.status !== "active") continue;
    const value = row.expires_at ? Date.parse(String(row.expires_at)) : 0;
    if (Number.isFinite(value) && value > currentExpiry) currentExpiry = value;
  }

  const remainingMs = Math.max(0, currentExpiry - now);
  const bankCapMs = MAX_BANK_HOURS * 3600 * 1000;
  if (remainingMs >= bankCapMs) {
    return json(
      { ok: false, message: "Your Pro bank is full: 3 days is the most you can bank from ads. Use some Pro first." },
      409,
    );
  }

  const newExpiry = Math.min(currentExpiry + REWARD_HOURS * 3600 * 1000, now + bankCapMs);

  const { error: insertError } = await admin.from("entitlements").insert({
    user_id: caller.userId,
    source: "rewarded",
    plan: "pro",
    status: "active",
    starts_at: nowIso,
    expires_at: new Date(newExpiry).toISOString(),
  });
  if (insertError) {
    console.error("rewarded-claim insert failed:", insertError.message);
    return json({ ok: false, message: "Could not add the reward. Try again." }, 500);
  }

  const hoursLeft = Math.round(((newExpiry - now) / 3600000) * 10) / 10;
  return json({
    ok: true,
    granted_hours: REWARD_HOURS,
    expires_at: new Date(newExpiry).toISOString(),
    bank_cap_hours: MAX_BANK_HOURS,
    integrity: integrity.verdict,
    message: `24 hours of Pro added. Pro is active for ${hoursLeft} more hours.`,
  });
});
