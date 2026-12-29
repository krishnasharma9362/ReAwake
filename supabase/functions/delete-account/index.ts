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
