import type { Alarm, FocusEntry, WakeLog } from "../types";
import { scoreBreakdown, type ScoreBreakdown, type ScorePeriod } from "../lib/scoring";

/**
 * Leaderboard interface. The local provider below is the only provider now.
 *
 * TODO(owner): add a Supabase provider. It should:
 * 1. call `submitScore` after an alarm is completed;
 * 2. call `fetchRankings(period)` for daily/weekly/all-time rows;
 * 3. return the same `LeaderboardRow` shape, so the UI does not change;
 * 4. verify the score on the server from raw wake entries, not from the client
 *    total alone.
 */
export interface LeaderboardRow {
  id: string;
  name: string;
  score: number;
  rank: number | null;
  isMe: boolean;
  breakdown?: ScoreBreakdown;
}

export interface LeaderboardResult {
  period: ScorePeriod;
  rows: LeaderboardRow[];
  me: LeaderboardRow;
  otherUsers: number;
  generatedAt: number;
  source: "local" | "server";
}

export interface ScoreSubmission {
  period: ScorePeriod;
  score: ScoreBreakdown;
  at: number;
}

export interface LeaderboardService {
  id: "local" | "supabase";
  submitScore(submission: ScoreSubmission): Promise<{ ok: boolean; message: string }>;
  fetchRankings(
    period: ScorePeriod,
    mine: { name: string; breakdown: ScoreBreakdown },
  ): Promise<LeaderboardResult>;
}

export function localLeaderboardService(): LeaderboardService {
  return {
    id: "local",
    // The local provider keeps no submitted copy. The score is read from the
    // same saved wake log, so a rewrite cannot inflate it.
    submitScore: async () => ({
      ok: true,
      message: "Score saved on this phone. No server is connected.",
    }),
    fetchRankings: async (period, mine) => {
      const me: LeaderboardRow = {
        id: "me",
        name: mine.name || "You",
        score: mine.breakdown.total,
        // No other real users means no honest rank yet.
        rank: null,
        isMe: true,
        breakdown: mine.breakdown,
      };
      return {
        period,
        rows: [me],
        me,
        otherUsers: 0,
        generatedAt: Date.now(),
        source: "local",
      };
    },
  };
}

export function leaderboardService(): LeaderboardService {
  return localLeaderboardService();
}

/** Build the one score object used by the UI and a future server call. */
export function myScore(
  log: WakeLog[],
  focusLog: FocusEntry[],
  alarms: Alarm[],
  period: ScorePeriod,
): ScoreBreakdown {
  return scoreBreakdown(log, focusLog, alarms, period);
}
