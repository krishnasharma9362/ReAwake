// Edge Function: email-consent
// Self-contained: paste this whole file into the Supabase Edge Function
// editor for "email-consent". It has no other file imports.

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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let body: { optIn?: boolean; at?: number } = {};
  try { body = await req.json(); } catch { body = {}; }
  const optIn = body.optIn === true;
  const at = typeof body.at === "number" ? new Date(body.at).toISOString() : new Date().toISOString();

  const caller = await callerClient(req);
  const admin = adminClient();
  if (caller) {
    const { error } = await admin.from("profiles").update({
      email_opt_in: optIn,
      email_opt_in_at: optIn ? at : null,
    }).eq("id", caller.userId);
    if (error) return json({ ok: false, message: error.message }, 500);
  }

  return json({ ok: true, message: optIn ? "Email updates turned on." : "Email updates turned off." });
});
