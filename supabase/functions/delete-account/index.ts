import { callerClient, adminClient } from "../_shared/supabase.ts";
import { corsHeaders, json } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, message: "Sign in before deleting an account." }, 401);

  let body: { confirm?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  if (body.confirm !== "DELETE") return json({ ok: false, message: "Confirmation is required." });

  const admin = adminClient();
  const id = caller.userId;
  await admin.from("entitlements").delete().eq("user_id", id);
  await admin.from("wake_events").delete().eq("user_id", id);
  await admin.from("referrals").delete().or(`referrer_id.eq.${id},referred_id.eq.${id}`);
  await admin.from("support_tickets").delete().eq("user_id", id);
  await admin.from("profiles").delete().eq("id", id);

  // Keep a hashed record only if a legal_retention table exists; otherwise the
  // auth user deletion below removes all readable account data.
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return json({ ok: false, message: "The server could not delete the account. Contact support." });

  return json({ ok: true, message: "Your account and server data were deleted." });
});
