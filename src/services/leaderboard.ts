import type { Alarm, FocusEntry, WakeLog } from "../types";
import { scoreBreakdown, type ScoreBreakdown, type ScorePeriod } from "../lib/scoring";
import { supabase } from "../lib/supabase";
import { fetchServerRankingRows, type RankingRow } from "./backend";

/**
 * Leaderboard interface. Only real rows are shown. With no server, or in guest
 * mode, the only row is the user's own real score and the rank is null.
 *
 * The Supabase provider reads the `leaderboard` view (or `leaderboard_scores`).
 * The server should compute the score from raw wake_events, using the same
 * weights as src/lib/scoring.ts. The client score is only a local explanation.
 */
export interface LeaderboardRow {
  id: string;
  name: string;
  avatarUrl?: string;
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
    mine: { name: string; breakdown: ScoreBreakdown; userId?: string },
  ): Promise<LeaderboardResult>;
}

export function localLeaderboardService(): LeaderboardService {
  return {
    id: "local",
    submitScore: async () => ({
      ok: true,
      message: "Score saved on this phone. No server is connected.",
    }),
    fetchRankings: async (period, mine) => {
      const me: LeaderboardRow = {
        id: "me",
        name: mine.name || "You",
        score: mine.breakdown.total,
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

function periodOf(row: RankingRow): ScorePeriod | null {
  const raw = String(row.period ?? row.period_key ?? "").toLowerCase();
  if (!raw) return null;
  if (raw === "daily" || raw === "day") return "daily";
  if (raw === "weekly" || raw === "week") return "weekly";
  if (raw === "all" || raw === "all-time" || raw === "all_time" || raw === "alltime") return "all";
  return null;
}

function scoreOf(row: RankingRow): number {
  const value = row.score ?? row.total ?? row.points ?? 0;
  return Number.isFinite(Number(value)) ? Math.max(0, Math.round(Number(value))) : 0;
}

async function myId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export function supabaseLeaderboardService(): LeaderboardService {
  return {
    id: "supabase",
    submitScore: async () => ({
      ok: true,
      message: "Wake events are sent when you finish an alarm.",
    }),
    fetchRankings: async (period, mine) => {
      const local = await localLeaderboardService().fetchRankings(period, mine);
      const id = await myId();
      if (!id) return local;
      const rows = await fetchServerRankingRows();
      if (rows === null) return local;

      const hasPeriodColumn = rows.some((row) => periodOf(row) !== null);
      // A view without a period column is all-time only. Do not mix it into a
      // daily or weekly board and pretend the number is for that period.
      if (!hasPeriodColumn && period !== "all") return local;

      const filtered = rows.filter((row) => {
        const rowPeriod = periodOf(row);
        return rowPeriod === null || rowPeriod === period;
      });
      const mapped: LeaderboardRow[] = filtered
        .map((row, index) => {
          const rowId = String(row.user_id ?? row.id ?? `row-${index}`);
          return {
            id: rowId,
            name: (row.display_name || row.name || "ReWakey user").trim(),
            avatarUrl: row.avatar_url ?? undefined,
            score: scoreOf(row),
            rank: typeof row.rank === "number" && Number.isFinite(row.rank) ? row.rank : index + 1,
            isMe: rowId === id,
          };
        })
        .sort((a, b) => b.score - a.score)
        .map((row, index) => ({ ...row, rank: row.rank ?? index + 1 }));

      const serverMe = mapped.find((row) => row.isMe);
      const me: LeaderboardRow = serverMe
        ? { ...serverMe, breakdown: mine.breakdown }
        : { ...local.me, id, name: mine.name || "You" };
      const merged = serverMe ? mapped : [...mapped, me];
      return {
        period,
        rows: merged,
        me,
        otherUsers: merged.filter((row) => !row.isMe).length,
        generatedAt: Date.now(),
        source: "server",
      };
    },
  };
}

export function leaderboardService(signedIn: boolean): LeaderboardService {
  return signedIn && supabase ? supabaseLeaderboardService() : localLeaderboardService();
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
