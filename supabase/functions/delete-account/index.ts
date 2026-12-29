// Edge Function: delete-account
// Self-contained: paste this whole file into the Supabase Edge Function
// editor for "delete-account". It has no other file imports.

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
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, message: "Sign in before deleting an account." }, 401);

  let body: { confirm?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  if (body.confirm !== "DELETE") return json({ ok: false, message: "Confirmation is required." });

  const admin = adminClient();
  const id = caller.userId;

  const steps: { table: string; error: unknown }[] = [];
  const del = async (table: string, column = "user_id") => {
    const { error } = await admin.from(table).delete().eq(column, id);
    if (error) steps.push({ table, error });
  };
  await del("entitlements");
  await del("wake_events");
  // referrals uses referrer_id / referee_id
  {
    const { error } = await admin.from("referrals").delete().or(`referrer_id.eq.${id},referee_id.eq.${id}`);
    if (error) steps.push({ table: "referrals", error });
  }
  await del("support_tickets");
  await del("promo_redemptions");
  const { error: profileError } = await admin.from("profiles").delete().eq("id", id);
  if (profileError) steps.push({ table: "profiles", error: profileError });

  if (steps.length > 0) {
    const message = steps.map((s) => `${s.table}: ${(s.error as { message?: string })?.message ?? s.error}`).join("; ");
    return json({ ok: false, message: `Could not delete all server data: ${message}` }, 500);
  }

  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return json({ ok: false, message: "The server could not delete the account. Contact support." });

  return json({ ok: true, message: "Your account and server data were deleted." });
});
