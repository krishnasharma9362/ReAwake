// Edge Function: redeem-code
// Self-contained: paste this whole file into the Supabase Edge Function
// editor for "redeem-code". It has no other file imports.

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

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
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
  if (!caller) return json({ ok: false, message: "Sign in before you redeem a code." }, 401);

  let body: { code?: string; integrityToken?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  const code = String(body.code ?? "").trim().toUpperCase();
  if (!code) return json({ ok: false, message: "Enter a code." });
  if (code.length > 40 || !/^[A-Z0-9_-]+$/.test(code)) {
    return json({ ok: false, message: "That code is not valid." });
  }

  const admin = adminClient();

  const limit = await rateLimit(admin, "promo_redeem", caller.userId, 10, 3600);
  if (!limit.allowed) {
    return json({ ok: false, message: "Too many code attempts. Try again in an hour." }, 429);
  }

  const integrityToken = typeof body.integrityToken === "string" && body.integrityToken.length > 0
    ? body.integrityToken.slice(0, 20000)
    : null;
  const integrity = await checkIntegrity(integrityToken, "promo");
  if (integrity.enforced && integrity.verdict !== "valid") {
    return json({ ok: false, message: "This device could not be verified. Update the app from Google Play and try again." }, 403);
  }

  const codeHash = await sha256Hex(code);

  const { data: promo, error: promoError } = await admin
    .from("promo_codes")
    .select("*")
    .eq("code_hash", codeHash)
    .maybeSingle();
  if (promoError) return json({ ok: false, message: promoError.message }, 500);
  if (!promo) return json({ ok: false, message: "That code is not valid." });
  if (promo.active === false) return json({ ok: false, message: "That code is not active." });
  if (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now()) {
    return json({ ok: false, message: "That code has expired." });
  }
  if (promo.max_uses != null && (promo.used_count ?? 0) >= promo.max_uses) {
    return json({ ok: false, message: "That code has been used up." });
  }

  const { data: existing, error: existingError } = await admin
    .from("promo_redemptions")
    .select("id")
    .eq("user_id", caller.userId)
    .eq("code_id", promo.id)
    .maybeSingle();
  if (existingError) return json({ ok: false, message: existingError.message }, 500);
  if (existing) return json({ ok: false, message: "You already used this code." });

  const days = promo.reward_days === 7 ? 7 : 30;
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
  const nowIso = new Date().toISOString();

  const { error: redemptionError } = await admin.from("promo_redemptions").insert({
    user_id: caller.userId,
    code_id: promo.id,
    redeemed_at: nowIso,
  });
  if (redemptionError) return json({ ok: false, message: redemptionError.message ?? "Could not redeem this code." }, 500);

  const { error: promoUpdateError } = await admin
    .from("promo_codes")
    .update({ used_count: (promo.used_count ?? 0) + 1 })
    .eq("id", promo.id);
  if (promoUpdateError) return json({ ok: false, message: promoUpdateError.message }, 500);

  const { error: entitlementError } = await admin.from("entitlements").insert({
    user_id: caller.userId,
    source: "promo",
    plan: "pro",
    status: "active",
    starts_at: nowIso,
    expires_at: expiresAt,
  });
  if (entitlementError) return json({ ok: false, message: entitlementError.message }, 500);

  return json({ ok: true, granted_days: days, expires_at: expiresAt, message: `Code accepted: ${days} days of Pro.` });
});
