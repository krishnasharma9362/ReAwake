import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Promotional notice rules. They are enforced here, on the phone, and the
 * same limits belong on the server for any push message.
 *
 * - at most 3 promotional notices in any 7 days
 * - none between 22:00 and 07:00 (the user's sleep hours)
 * - none while an alarm rings (the caller checks this)
 * - no fake urgency: the copy is plain
 */
const KEY = "rewakey.promo.history.v1";
const MAX_PER_WEEK = 3;
const QUIET_START = 22;
const QUIET_END = 7;

export interface PromoDecision {
  allowed: boolean;
  reason?: "quiet-hours" | "weekly-cap";
}

export function inQuietHours(date: Date): boolean {
  const hour = date.getHours();
  return hour >= QUIET_START || hour < QUIET_END;
}

export function promoAllowed(history: number[], at: Date): PromoDecision {
  if (inQuietHours(at)) return { allowed: false, reason: "quiet-hours" };
  const weekAgo = at.getTime() - 7 * 24 * 60 * 60 * 1000;
  const recent = history.filter((stamp) => stamp > weekAgo);
  if (recent.length >= MAX_PER_WEEK) return { allowed: false, reason: "weekly-cap" };
  return { allowed: true };
}

async function readHistory(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is number => typeof item === "number") : [];
  } catch {
    return [];
  }
}

/** Record one promotional notice, so the weekly cap is real. */
export async function recordPromo(at = new Date()): Promise<void> {
  const history = await readHistory();
  const weekAgo = at.getTime() - 7 * 24 * 60 * 60 * 1000;
  try {
    await AsyncStorage.setItem(
      KEY,
      JSON.stringify([...history.filter((stamp) => stamp > weekAgo), at.getTime()]),
    );
  } catch {
    // A failed save only means the cap is remembered less well.
  }
}

export async function canSendPromo(at = new Date()): Promise<boolean> {
  return promoAllowed(await readHistory(), at).allowed;
}
