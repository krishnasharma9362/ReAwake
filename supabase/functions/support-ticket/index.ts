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

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  const first = forwarded.split(",")[0]?.trim();
  return (first || req.headers.get("x-real-ip") || "unknown").slice(0, 60);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, message: "Use POST." }, 405);

  let body: {
    contactEmail?: string;
    category?: string;
    subject?: string;
    message?: string;
    appVersion?: string;
  } = {};
  try { body = await req.json(); } catch { body = {}; }

  const email = String(body.contactEmail ?? "").trim().toLowerCase();
  const subject = String(body.subject ?? "").trim().slice(0, 120);
  const message = String(body.message ?? "").trim().slice(0, 4000);
  const rawCategory = String(body.category ?? "other").trim().toLowerCase();
  const category = ["login", "alarm", "billing", "account", "other"].includes(rawCategory) ? rawCategory : "other";
  const appVersion = String(body.appVersion ?? "").trim().slice(0, 40) || null;
  if (email.length > 254 || !EMAIL_RE.test(email)) return json({ ok: false, message: "Enter a valid email address." });
  if (subject.length < 3 || message.length < 3) return json({ ok: false, message: "Fill in subject and message." });

  const caller = await callerClient(req);
  const admin = adminClient();

  // One ticket per email every 2 hours, enforced on the server.
  const twoHoursAgo = new Date(Date.now() - 2 * 3600000).toISOString();
  const { count, error: countError } = await admin
    .from("support_tickets")
    .select("id", { count: "exact", head: true })
    .eq("contact_email", email)
    .gte("created_at", twoHoursAgo);
  if (countError) return json({ ok: false, message: countError.message }, 500);
  if ((count ?? 0) >= 1) {
    return json({ ok: false, message: "Please wait 2 hours before opening another ticket." }, 429);
  }

  // Abuse control: at most 5 tickets per network address per day.
  const ip = clientIp(req);
  const dayAgo = new Date(Date.now() - 24 * 3600000).toISOString();
  const { count: ipCount, error: ipError } = await admin
    .from("support_tickets")
    .select("id", { count: "exact", head: true })
    .eq("sender_ip", ip)
    .gte("created_at", dayAgo);
  if (ipError) return json({ ok: false, message: "Could not save the ticket. Try again later." }, 500);
  if ((ipCount ?? 0) >= 5) {
    return json({ ok: false, message: "Too many tickets from this connection. Try again tomorrow." }, 429);
  }

  const { data, error } = await admin.from("support_tickets").insert({
    contact_email: email,
    category,
    subject,
    message,
    user_id: caller?.userId ?? null,
    app_version: appVersion,
    sender_ip: ip,
    status: "open",
  }).select("id").single();

  if (error) return json({ ok: false, message: "Could not save the ticket." }, 500);
  return json({ ok: true, message: "Ticket created. We reply within 72 hours.", ticketId: data?.id });
});
