import AsyncStorage from "@react-native-async-storage/async-storage";

import { REFERRAL_BASE_URL } from "../config";
import { supabase } from "../lib/supabase";
import type { Account } from "../types";
import { fetchProfile } from "./auth";
import { getIntegrityToken } from "./integrity";

/**
 * Referral rule:
 * A successful referral tops up the remaining Pro validity to 7 days from the
 * qualification time. It is not a 7-day addition. Example: 3 days left becomes
 * 7 days left, not 10. If more than 7 days remain, the expiry does not shrink.
 *
 * A referral is successful only when the referred user installs, enters the
 * code, and finishes their first real alarm mission. The server decides this.
 * The client only displays the result. It never grants Pro.
 *
 * TODO(owner): deploy the `referral-qualify` Edge Function.
 * Contract: POST /functions/v1/referral-qualify
 *   body: { code: string }
 *   result: { ok, status: "pending"|"qualified"|"rejected", message }
 * The function must:
 * - block self-referral by account, device and phone number;
 * - block reinstall farming and more than one code per account;
 * - require the first mission after the code entry;
 * - set profiles.referred_by and the referrals row;
 * - on qualification, grant Pro to BOTH referrer and referred;
 * - set each entitlement expiry to max(current_expiry, now + 7 days).
 */
export const REFERRAL_REWARD_DAYS = 7;

export interface ReferralRecord {
  code: string;
  joinedAt: number;
  firstMissionAt: number | null;
  status: "pending" | "qualified" | "rejected";
}

export interface ReferralSummary {
  code: string;
  link: string;
  joined: number;
  pending: number;
  qualified: number;
  rewardExpiresAt: number | null;
  records: ReferralRecord[];
  source: "local" | "server";
  /** Status of this account as a referred user. */
  referredStatus: "none" | "pending" | "qualified";
  referredRewardExpiresAt: number | null;
}

export interface ReferralService {
  id: "local" | "server";
  getSummary(account: Account | null): Promise<ReferralSummary>;
  recordReferral(code: string): Promise<{ ok: boolean; message: string }>;
  completeFirstAlarm(account: Account | null): Promise<{ ok: boolean; message: string }>;
}

const KEY = "rewakey.referral.v1";

function codeFrom(seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return `RAW${hash.toString(36).toUpperCase().padStart(4, "0").slice(-4)}`;
}

function shareLink(code: string): string {
  if (REFERRAL_BASE_URL) {
    return `${REFERRAL_BASE_URL.replace(/\/$/, "")}/${encodeURIComponent(code)}`;
  }
  return `rewakey://referral?code=${encodeURIComponent(code)}`;
}

function emptySummary(code: string, source: "local" | "server"): ReferralSummary {
  return {
    code,
    link: shareLink(code),
    joined: 0,
    pending: 0,
    qualified: 0,
    rewardExpiresAt: null,
    records: [],
    source,
    referredStatus: "none",
    referredRewardExpiresAt: null,
  };
}

export const localReferralService: ReferralService = {
  id: "local",
  getSummary: async (account) => {
    let stable = account?.email ?? "";
    try {
      const saved = await AsyncStorage.getItem(KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { code?: string };
        if (parsed.code) stable = parsed.code;
      }
      if (!stable) stable = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const code = stable.startsWith("RAW") ? stable : codeFrom(stable);
      if (!saved) await AsyncStorage.setItem(KEY, JSON.stringify({ code, records: [] }));
      return emptySummary(code, "local");
    } catch {
      return emptySummary(codeFrom(account?.email ?? "local"), "local");
    }
  },
  recordReferral: async (raw) => {
    const code = raw.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,20}$/.test(code)) {
      return { ok: false, message: "Enter a valid ReWakey code." };
    }
    return {
      ok: false,
      message: "Sign in to claim a referral code. Guest codes stay on this phone.",
    };
  },
  completeFirstAlarm: async () => ({ ok: false, message: "Sign in to qualify a referral." }),
};

/**
 * Read the message from a failed Edge Function call. supabase-js puts the
 * response in `error.context` and leaves `data` empty for a non-2xx answer.
 * Without this, every real error turned into "Could not reach the service".
 */
export async function functionErrorMessage(error: unknown, data?: unknown): Promise<string | null> {
  const fromData = (data as { message?: unknown } | null | undefined)?.message;
  if (typeof fromData === "string" && fromData.length > 0) return fromData;
  const context = (error as { context?: { json?: () => Promise<unknown> } } | null | undefined)?.context;
  try {
    const body = await context?.json?.();
    const message = (body as { message?: unknown } | null | undefined)?.message;
    if (typeof message === "string" && message.length > 0) return message;
  } catch {
    // The body was not JSON or was already read.
  }
  const raw = (error as { message?: unknown } | null | undefined)?.message;
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

export function supabaseReferralService(): ReferralService {
  return {
    id: "server",
    getSummary: async (account) => {
      if (!supabase || !account?.id) return emptySummary("", "server");
      const profile = await fetchProfile(account.id);
      let code = profile?.referral_code || account.referralCode || "";
      if (!code) {
        code = codeFrom(account.id || account.email || "guest");
        try {
          await supabase.from("profiles").upsert(
            { id: account.id, email: account.email, referral_code: code },
            { onConflict: "id" },
          );
        } catch {
          // Display the generated code even if the profile write fails.
        }
      }
      const { data, error } = await supabase
        .from("referrals")
        .select("*")
        .eq("referrer_id", account.id);
      if (error) return emptySummary(code, "server");
      const rows = (data ?? []) as Record<string, unknown>[];
      const records: ReferralRecord[] = rows.map((row) => {
        const status =
          row.status === "qualified" || row.status === "rewarded"
            ? "qualified"
            : row.status === "rejected"
              ? "rejected"
              : "pending";
        return {
          code,
          joinedAt: Date.parse(String(row.created_at ?? row.joined_at ?? "")) || Date.now(),
          firstMissionAt: row.qualified_at ? Date.parse(String(row.qualified_at)) : null,
          status,
        };
      });
      // Referred-user status: this account as the referred side.
      let referredStatus: "none" | "pending" | "qualified" = "none";
      let referredRewardExpiresAt: number | null = null;
      try {
        const { data: referredRows } = await supabase
          .from("referrals")
          .select("*")
          .eq("referee_id", account.id);
        const referred = (referredRows ?? [])[0] as Record<string, unknown> | undefined;
        if (referred) {
          referredStatus =
            referred.status === "qualified" || referred.status === "rewarded" ? "qualified" : "pending";
        }
      } catch {
        // Keep "none" on read failure.
      }
      return {
        code,
        link: shareLink(code),
        joined: records.length,
        pending: records.filter((row) => row.status === "pending").length,
        qualified: records.filter((row) => row.status === "qualified").length,
        rewardExpiresAt: null,
        records,
        source: "server",
        referredStatus,
        referredRewardExpiresAt,
      };
    },
    recordReferral: async (raw) => {
      if (!supabase) return { ok: false, message: "Referrals are not connected in this build." };
      const code = raw.trim().toUpperCase();
      if (!/^[A-Z0-9]{4,20}$/.test(code)) {
        return { ok: false, message: "Enter a valid ReWakey code." };
      }
      const { data: userData } = await supabase.auth.getUser();
      const id = userData.user?.id;
      if (!id) return { ok: false, message: "Sign in before you claim a code." };
      const integrityToken = await getIntegrityToken("referral");
      let data: unknown = null;
      let error: unknown = null;
      try {
        const result = await supabase.functions.invoke("referral-qualify", {
          body: { code, integrityToken },
        });
        data = result.data;
        error = result.error;
      } catch {
        return { ok: false, message: "Could not reach the referral service. Try again later." };
      }
      if (error) {
        // A rejected call (400, 403, 429, 500) carries its message in the
        // response body. Read it, so the user sees the real reason.
        const message = await functionErrorMessage(error, data);
        return {
          ok: false,
          message: message || "Could not reach the referral service. Try again later.",
        };
      }
      const body = (data ?? {}) as { ok?: boolean; status?: string; message?: string };
      if (body.ok !== true) {
        return { ok: false, message: body.message || "That code could not be claimed." };
      }
      return { ok: true, message: body.message || "Code saved. The reward is added after your first alarm." };
    },
    completeFirstAlarm: async (account) => {
      if (!supabase || !account?.id) return { ok: false, message: "Sign in to qualify a referral." };
      const integrityToken = await getIntegrityToken("referral");
      let data: unknown = null;
      let error: unknown = null;
      try {
        const result = await supabase.functions.invoke("referral-qualify", {
          body: { alarmCompleted: true, integrityToken },
        });
        data = result.data;
        error = result.error;
      } catch {
        return { ok: false, message: "Could not reach the referral service." };
      }
      if (error) {
        const message = await functionErrorMessage(error, data);
        return { ok: false, message: message || "Could not reach the referral service." };
      }
      const body = (data ?? {}) as { ok?: boolean; message?: string };
      return { ok: body.ok === true, message: body.message || "Referral checked." };
    },
  };
}

export function testReferralService(account: Account | null): ReferralService {
  return {
    id: "local",
    getSummary: async () => {
      const seed = account?.id || account?.name || "TEST";
      const code = `TEST${seed.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6) || "LOCAL"}`;
      const summary = emptySummary(code, "local");
      return { ...summary, code };
    },
    recordReferral: async () => ({
      ok: false,
      message: "Test account: referral codes are not saved or rewarded.",
    }),
    completeFirstAlarm: async () => ({ ok: false, message: "Test account: referrals are not saved." }),
  };
}

export function referralService(account: Account | null): ReferralService {
  const isTest = account?.method === "test" || account?.preview === true;
  if (isTest) return testReferralService(account);
  return account?.id && supabase ? supabaseReferralService() : localReferralService;
}

/**
 * Share text. It says what the receiver gets, what the sender gets, how to
 * redeem, and includes the code and the link.
 */
export function referralShareText(code: string): string {
  const link = shareLink(code);
  return [
    `Wake up on time with ReWakey. Use my code ${code} and we both get 1 week of Pro.`,
    "",
    "You get: 1 week of Pro after your first alarm (a 7-day top-up, max 7 days).",
    "I get: 1 week of Pro too.",
    "How to redeem: install ReWakey, sign in with Google, then open Settings → Refer & Earn → Enter friend's code and type my code.",
    "",
    `My code: ${code}`,
    link,
  ].join("\n");
}
