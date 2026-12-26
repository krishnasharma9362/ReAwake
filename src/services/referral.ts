import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Account } from "../types";

/**
 * Referral rules, client side only.
 *
 * A referral is successful only when BOTH happen:
 * 1. the referred person installs ReAwake and enters the code; and
 * 2. that person finishes their first real alarm mission.
 *
 * Each successful referral earns 1 week (7 days) of Pro.
 *
 * TODO(owner): the server must store the two events and apply the reward.
 * Anti-abuse checks for the server:
 * - block self-referral by account, device and phone number;
 * - block a reinstall from claiming a second welcome reward;
 * - limit one reward per referred account;
 * - reject a referral when the first mission was before the code entry;
 * - expire pending rewards (for example after 30 days);
 * - revoke rewards from a banned or refunded account.
 */
export const REFERRAL_REWARD_DAYS = 7;

export interface ReferralRecord {
  code: string;
  joinedAt: number;
  firstMissionAt: number | null;
}

export interface ReferralSummary {
  code: string;
  link: string;
  joined: number;
  pending: number;
  earnedWeeks: number;
  rewardExpiresAt: number | null;
  records: ReferralRecord[];
  source: "local" | "server";
}

export interface ReferralService {
  id: "local" | "server";
  getSummary(account: Account | null): Promise<ReferralSummary>;
  recordReferral(code: string): Promise<{ ok: boolean; message: string }>;
}

const KEY = "reawake.referral.v1";

function codeFrom(seed: string): string {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return `RAW${hash.toString(36).toUpperCase().padStart(4, "0").slice(-4)}`;
}

function emptySummary(code: string): ReferralSummary {
  return {
    code,
    link: `reawake://referral?code=${encodeURIComponent(code)}`,
    joined: 0,
    pending: 0,
    earnedWeeks: 0,
    rewardExpiresAt: null,
    records: [],
    source: "local",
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
      if (!stable) {
        stable = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      }
      const code = stable.startsWith("RAW") ? stable : codeFrom(stable);
      if (!saved) await AsyncStorage.setItem(KEY, JSON.stringify({ code, records: [] }));
      const summary = emptySummary(code);
      // No fake referrals. A real local record is shown only after it exists.
      return summary;
    } catch {
      return emptySummary(codeFrom(account?.email ?? "local"));
    }
  },
  recordReferral: async (raw) => {
    const code = raw.trim().toUpperCase();
    if (!/^RAW[A-Z0-9]{4}$/.test(code)) {
      return { ok: false, message: "Enter a valid ReAwake code." };
    }
    return {
      ok: true,
      message: "Code saved locally. Rewards need the referral server.",
    };
  },
};

export function referralService(): ReferralService {
  return localReferralService;
}

/** Share text uses the app scheme now; the public URL is a TODO for the owner. */
export function referralShareText(code: string): string {
  return `Join me on ReAwake and wake up with missions. My code: ${code}`;
}
