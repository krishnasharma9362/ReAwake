import { callerClient, adminClient } from "../_shared/supabase.ts";
import { corsHeaders, json } from "../_shared/cors.ts";

const REWARD_DAYS = 7;

async function grantReferralReward(admin: ReturnType<typeof adminClient>, ids: string[], code: string): Promise<string> {
  const now = Date.now();
  const baseExpiry = now + 7 * 86400000;
  let maxExisting = 0;
  for (const id of ids) {
    const { data } = await admin.from("entitlements").select("expires_at").eq("user_id", id);
    for (const row of data ?? []) {
      const value = row?.expires_at ? Date.parse(String(row.expires_at)) : 0;
      if (value > maxExisting) maxExisting = value;
    }
  }
  const expiresAt = new Date(Math.max(baseExpiry, maxExisting || baseExpiry)).toISOString();
  for (const id of ids) {
    await admin.from("entitlements").insert({
      user_id: id,
      source: "promo",
      label: "Referral reward",
      code,
      starts_at: new Date().toISOString(),
      expires_at: expiresAt,
    });
  }
  return expiresAt;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const caller = await callerClient(req);
  if (!caller) return json({ ok: false, status: "rejected", message: "Sign in before you claim a code." }, 401);

  let body: { code?: string; alarmCompleted?: boolean } = {};
  try { body = await req.json(); } catch { body = {}; }

  const admin = adminClient();

  // A completed alarm can qualify a referral that was saved earlier.
  if (body.alarmCompleted === true) {
    const { data: profile } = await admin.from("profiles").select("*").eq("id", caller.userId).maybeSingle();
    if (!profile?.referred_by) {
      return json({ ok: true, status: "none", message: "No referral is pending for this account." });
    }
    const { data: referral } = await admin
      .from("referrals")
      .select("*")
      .eq("referred_id", caller.userId)
      .eq("status", "pending")
      .maybeSingle();
    if (!referral) {
      return json({ ok: true, status: "qualified", message: "Referral already handled." });
    }
    const { data: events } = await admin
      .from("wake_events")
      .select("event_at")
      .eq("user_id", caller.userId)
      .limit(1);
    if (!(events && events.length > 0)) {
      return json({ ok: true, status: "pending", message: "The reward is added after your first alarm." });
    }
    const { data: referrer } = await admin.from("profiles").select("id").eq("referral_code", profile.referred_by).maybeSingle();
    const ids = [referrer?.id, caller.userId].filter(Boolean) as string[];
    const expiresAt = await grantReferralReward(admin, ids, profile.referred_by);
    await admin.from("referrals").update({ status: "qualified", qualified_at: new Date().toISOString() }).eq("id", referral.id);
    return json({ ok: true, status: "qualified", message: "Referral qualified. Pro added to both accounts." });
  }

  const code = String(body.code ?? "").trim().toUpperCase();
  const codeOk = /^[A-Z0-9]{4,20}$/.test(code);
  if (!codeOk) {
    return json({ ok: false, status: "rejected", message: "Enter a valid ReWakey code." });
  }

  const { data: profile } = await admin.from("profiles").select("*").eq("id", caller.userId).maybeSingle();
  if (profile?.referred_by) {
    return json({ ok: false, status: "rejected", message: "This account already used a referral code." });
  }

  const { data: referrer } = await admin.from("profiles").select("id").eq("referral_code", code).maybeSingle();
  if (!referrer) return json({ ok: false, status: "rejected", message: "That code was not found." });
  if (referrer.id === caller.userId) {
    return json({ ok: false, status: "rejected", message: "You cannot use your own code." });
  }

  // Require at least one completed wake event after this claim before qualifying.
  const { data: events } = await admin
    .from("wake_events")
    .select("event_at")
    .eq("user_id", caller.userId)
    .order("event_at", { ascending: false })
    .limit(1);

  await admin.from("profiles").update({ referred_by: code }).eq("id", caller.userId).is("referred_by", null);
  const { data: referral } = await admin.from("referrals").insert({
    referrer_id: referrer.id,
    referred_id: caller.userId,
    code,
    status: (events?.length ?? 0) > 0 ? "qualified" : "pending",
  }).select().single();

  if ((events?.length ?? 0) > 0) {
    const ids = [referrer.id, caller.userId];
    await grantReferralReward(admin, ids, code);
    if (referral) {
      await admin.from("referrals").update({ status: "qualified", qualified_at: new Date().toISOString() }).eq("id", referral.id);
    }
    return json({ ok: true, status: "qualified", message: "Referral qualified. Pro added to both accounts." });
  }

  return json({ ok: true, status: "pending", message: "Code saved. The reward is added after your first alarm." });
});
