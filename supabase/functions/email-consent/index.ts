import { callerClient, adminClient } from "../_shared/supabase.ts";
import { corsHeaders, json } from "../_shared/cors.ts";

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
