// Edge Function: support-ticket
// Self-contained: paste this whole file into the Supabase Edge Function
// editor for "support-ticket". It has no other file imports.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/* Shared Supabase helpers, inlined so this file is self-contained. */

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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let body: {
    contactEmail?: string;
    category?: string;
    subject?: string;
    message?: string;
    userId?: string;
    appVersion?: string;
  } = {};
  try { body = await req.json(); } catch { body = {}; }

  const email = String(body.contactEmail ?? "").trim();
  const subject = String(body.subject ?? "").trim().slice(0, 120);
  const message = String(body.message ?? "").trim().slice(0, 4000);
  const category = String(body.category ?? "general").trim().slice(0, 40);
  if (!EMAIL_RE.test(email)) return json({ ok: false, message: "Enter a valid email address." });
  if (!subject || !message) return json({ ok: false, message: "Fill in subject and message." });

  const admin = adminClient();
  const oneHourAgo = new Date(Date.now() - 3600000).toISOString();
  const { count, error: countError } = await admin
    .from("support_tickets")
    .select("id", { count: "exact", head: true })
    .eq("contact_email", email)
    .gte("created_at", oneHourAgo);
  if (countError) return json({ ok: false, message: countError.message }, 500);
  if ((count ?? 0) >= 3) {
    return json({ ok: false, message: "Too many tickets. Please wait before opening another." });
  }

  const { data, error } = await admin.from("support_tickets").insert({
    contact_email: email,
    category,
    subject,
    message,
    user_id: body.userId ?? null,
    app_version: body.appVersion ?? null,
    status: "open",
  }).select("id").single();

  if (error) return json({ ok: false, message: "Could not save the ticket." });
  return json({ ok: true, message: "Ticket created. We reply within 72 hours.", ticketId: data?.id });
});
