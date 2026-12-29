import { callerClient } from "../_shared/supabase.ts";
import { corsHeaders, json } from "../_shared/cors.ts";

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
