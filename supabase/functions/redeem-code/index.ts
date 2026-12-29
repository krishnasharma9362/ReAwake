import { callerClient, adminClient } from "../_shared/supabase.ts";
import { corsHeaders, json } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, message: "Sign in before you redeem a code." }, 401);

  let body: { code?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  const code = String(body.code ?? "").trim();
  if (!code) return json({ ok: false, message: "Enter a code." });

  const admin = adminClient();
  const { data: promo, error } = await admin
    .from("promo_codes")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (error || !promo) return json({ ok: false, message: "That code is not valid." });
  if (promo.active === false) return json({ ok: false, message: "That code is not active." });
  if (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now()) {
    return json({ ok: false, message: "That code has expired." });
  }
  if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
    return json({ ok: false, message: "That code has been used up." });
  }

  const { data: existing } = await admin
    .from("promo_redemptions")
    .select("id")
    .eq("user_id", caller.userId)
    .eq("code", code)
    .maybeSingle();
  if (existing) return json({ ok: false, message: "You already used this code." });

  const days = promo.granted_days === 7 ? 7 : 30;
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
  const { error: insertError } = await admin.from("promo_redemptions").insert({
    user_id: caller.userId,
    code,
    granted_days: days,
    expires_at: expiresAt,
  });
  if (insertError) return json({ ok: false, message: "Could not redeem this code." });

  await admin.from("promo_codes").update({ used_count: (promo.used_count ?? 0) + 1 }).eq("code", code);
  await admin.from("entitlements").insert({
    user_id: caller.userId,
    source: "promo",
    label: `${days}-day promo code`,
    code,
    starts_at: new Date().toISOString(),
    expires_at: expiresAt,
  });

  return json({ ok: true, granted_days: days, expires_at: expiresAt, message: `Code accepted: ${days} days of Pro.` });
});
