import { callerClient, adminClient } from "../_shared/supabase.ts";
import { corsHeaders, json } from "../_shared/cors.ts";

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, message: "Sign in before you redeem a code." }, 401);

  let body: { code?: string } = {};
  try { body = await req.json(); } catch { body = {}; }
  const code = String(body.code ?? "").trim().toUpperCase();
  if (!code) return json({ ok: false, message: "Enter a code." });

  const admin = adminClient();
  const codeHash = await sha256Hex(code);

  const { data: promo, error: promoError } = await admin
    .from("promo_codes")
    .select("*")
    .eq("code_hash", codeHash)
    .maybeSingle();
  if (promoError) return json({ ok: false, message: promoError.message }, 500);
  if (!promo) return json({ ok: false, message: "That code is not valid." });
  if (promo.active === false) return json({ ok: false, message: "That code is not active." });
  if (promo.expires_at && new Date(promo.expires_at).getTime() <= Date.now()) {
    return json({ ok: false, message: "That code has expired." });
  }
  if (promo.max_uses != null && (promo.used_count ?? 0) >= promo.max_uses) {
    return json({ ok: false, message: "That code has been used up." });
  }

  const { data: existing, error: existingError } = await admin
    .from("promo_redemptions")
    .select("id")
    .eq("user_id", caller.userId)
    .eq("code_id", promo.id)
    .maybeSingle();
  if (existingError) return json({ ok: false, message: existingError.message }, 500);
  if (existing) return json({ ok: false, message: "You already used this code." });

  const days = promo.reward_days === 7 ? 7 : 30;
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
  const nowIso = new Date().toISOString();

  const { error: redemptionError } = await admin.from("promo_redemptions").insert({
    user_id: caller.userId,
    code_id: promo.id,
    redeemed_at: nowIso,
  });
  if (redemptionError) return json({ ok: false, message: redemptionError.message ?? "Could not redeem this code." }, 500);

  const { error: promoUpdateError } = await admin
    .from("promo_codes")
    .update({ used_count: (promo.used_count ?? 0) + 1 })
    .eq("id", promo.id);
  if (promoUpdateError) return json({ ok: false, message: promoUpdateError.message }, 500);

  const { error: entitlementError } = await admin.from("entitlements").insert({
    user_id: caller.userId,
    source: "promo",
    plan: "pro",
    status: "active",
    starts_at: nowIso,
    expires_at: expiresAt,
  });
  if (entitlementError) return json({ ok: false, message: entitlementError.message }, 500);

  return json({ ok: true, granted_days: days, expires_at: expiresAt, message: `Code accepted: ${days} days of Pro.` });
});
