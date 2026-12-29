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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, message: "Sign in before this action." }, 401);

  let body: { token?: string; action?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  if (!body.token) return json({ ok: false, message: "Missing integrity token." });

  // The owner must set GOOGLE_PLAY_SERVICE_ACCOUNT_JSON and
  // PLAY_INTEGRITY_PACKAGE_NAME. Without them this function fails closed.
  const serviceAccount = Deno.env.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON");
  const packageName = Deno.env.get("PLAY_INTEGRITY_PACKAGE_NAME");
  if (!serviceAccount || !packageName) {
    return json({ ok: false, message: "Play Integrity verification is not configured." });
  }

  // Token decoding requires a Google service-account JWT exchange. The owner
  // should replace this placeholder with the official Play Integrity client.
  return json({ ok: false, message: "Play Integrity verification is not implemented in this template." });
});
