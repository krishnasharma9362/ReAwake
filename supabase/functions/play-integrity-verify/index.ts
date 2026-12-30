// Edge Function: play-integrity-verify
// Self-contained: paste this whole file into the Supabase Edge Function
// editor for "play-integrity-verify". It has no other file imports.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/* Shared Supabase helpers, inlined so this file is self-contained. */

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
  if (!caller) return json({ ok: false, message: "Sign in before this action." }, 401);

  let body: { token?: string; action?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  const token = typeof body.token === "string" && body.token.length > 0 ? body.token.slice(0, 20000) : "";
  const action = String(body.action ?? "sign_in").slice(0, 40);
  if (!token) return json({ ok: false, message: "Missing integrity token." });

  const result = await checkIntegrity(token, action);
  if (result.verdict === "not_configured") {
    return json({ ok: false, configured: false, message: "Play Integrity verification is not configured." });
  }
  if (result.verdict === "valid") {
    return json({ ok: true, configured: true, message: "Device verified." });
  }
  return json({ ok: false, configured: true, message: "This device could not be verified." });
});
