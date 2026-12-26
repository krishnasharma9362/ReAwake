import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, Label } from "../components/ui";
import { periodLabel, type ScorePeriod } from "../lib/scoring";
import { leaderboardService, myScore, type LeaderboardResult } from "../services/leaderboard";
import { pad } from "../lib/time";
import { useTheme } from "../theme";
import type { Account, Alarm, FocusEntry, WakeLog } from "../types";

const PERIODS: { id: ScorePeriod; label: string }[] = [
  { id: "daily", label: "Today" },
  { id: "weekly", label: "Week" },
  { id: "all", label: "All time" },
];

/**
 * Real leaderboard. There are no bots. With no server, the only real row is
 * this user, and the screen says "Be the first" instead of inventing a rank.
 */
export function Leaderboard({
  visible,
  log,
  focusLog,
  alarms,
  name,
  account,
  onClose,
}: {
  visible: boolean;
  log: WakeLog[];
  focusLog: FocusEntry[];
  alarms: Alarm[];
  name: string;
  account?: Account | null;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [period, setPeriod] = useState<ScorePeriod>("weekly");
  const [result, setResult] = useState<LeaderboardResult | null>(null);
  const [busy, setBusy] = useState(false);

  const breakdown = useMemo(
    () => myScore(log, focusLog, alarms, period),
    [log, focusLog, alarms, period],
  );

  useEffect(() => {
    if (!visible) return;
    let live = true;
    setBusy(true);
    leaderboardService(Boolean(account?.id))
      .fetchRankings(period, { name, breakdown, userId: account?.id })
      .then((next) => {
        if (live) setResult(next);
      })
      .catch(() => undefined)
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [visible, period, name, breakdown, account?.id]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 18,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
          }}
        >
          <View>
            <Text style={{ color: theme.colors.text, fontSize: 17, fontWeight: "800" }}>Leaderboard</Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }}>
              Real wake-ups only.
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close leaderboard">
            <Text style={{ color: theme.colors.muted, fontSize: 24, lineHeight: 26 }}>×</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {PERIODS.map((item) => {
              const active = period === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setPeriod(item.id)}
                  style={{
                    flex: 1,
                    paddingVertical: 8,
                    borderRadius: 11,
                    alignItems: "center",
                    backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                    borderWidth: 1,
                    borderColor: active ? theme.colors.accent : theme.colors.border,
                  }}
                >
                  <Text
                    style={{
                      color: active ? theme.colors.accentText : theme.colors.textSoft,
                      fontSize: 11,
                      fontWeight: "800",
                    }}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Card style={{ gap: 4 }}>
            <Label>{periodLabel(period)} score</Label>
            <Text style={{ color: theme.colors.text, fontSize: 38, fontWeight: "900", letterSpacing: -1 }}>
              {breakdown.total}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              {breakdown.wakeUps} wake-ups · {Math.round(breakdown.successRate * 100)}% success ·{" "}
              {breakdown.streak} day streak
            </Text>
          </Card>

          {busy ? <ActivityIndicator color={theme.colors.accent} /> : null}

          <View style={{ gap: 6 }}>
            <Label>{period === "daily" ? "Today" : period === "weekly" ? "This week" : "All time"}</Label>
            {result && result.otherUsers === 0 ? (
              <View
                style={{
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: theme.colors.accent,
                  backgroundColor: theme.colors.accentSoft,
                  padding: 14,
                  gap: 4,
                }}
              >
                <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "900" }}>
                  🏁 Be the first on the leaderboard
                </Text>
                <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                  {result.source === "server"
                    ? "No other real users are on the server board yet. Your rank appears when they join."
                    : "You are the only real user on this phone. Your rank appears when other people join."}
                </Text>
              </View>
            ) : null}

            {result?.rows.map((row) => (
              <View
                key={row.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  padding: 12,
                  borderRadius: 14,
                  backgroundColor: row.isMe ? theme.colors.accentSoft : theme.colors.surface,
                  borderWidth: 1,
                  borderColor: row.isMe ? theme.colors.accent : theme.colors.border,
                }}
              >
                <Text style={{ width: 26, color: theme.colors.text, fontWeight: "900" }}>
                  {row.rank === null ? "—" : `#${row.rank}`}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
                    {row.name} {row.isMe ? "· You" : ""}
                  </Text>
                  <Text style={{ color: theme.colors.muted, fontSize: 10, marginTop: 1 }}>
                    {row.rank === null ? "Rank pending" : "Real score"}
                  </Text>
                </View>
                <Text style={{ color: theme.colors.accent, fontSize: 16, fontWeight: "900" }}>{row.score}</Text>
              </View>
            ))}
          </View>

          <Card style={{ gap: 8 }}>
            <Label>Your score breakdown</Label>
            <Line label="Wake-ups" value={`${breakdown.wakeUps} × 40 = +${breakdown.wakePoints}`} />
            <Line label="Early bonus" value={`${breakdown.earlyBonuses} × 10 = +${breakdown.earlyBonuses * 10}`} />
            <Line label="Mission speed" value={`+${breakdown.missionPoints}`} />
            <Line label="Focus time" value={`${breakdown.focusPoints} × 1 = +${breakdown.focusPoints}`} />
            <Line label="Streak" value={`+${breakdown.streakPoints}`} />
            <Line label="Consistency" value={`+${breakdown.consistencyPoints}`} />
            <Line label="Snooze penalty" value={`−${breakdown.snoozePenalty}`} danger={breakdown.snoozePenalty > 0} />
          </Card>

          <Card style={{ gap: 6 }}>
            <Label>How the score works</Label>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 17 }}>
              Wake-up 40 · early (≤07:00) +10 · mission speed 0–30 · 1 per 10 focus minutes ·
              streak 10/day (max 100) · consistency 0–20 · snooze −5 each. Score v1.
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 15 }}>
              Older wake-ups have no mission time or snooze count, so those lines stay at 0. No data
              is guessed. A server can compare users only after it verifies the same raw events.
            </Text>
          </Card>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

function Line({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
      <Text style={{ color: theme.colors.textSoft, fontSize: 11.5 }}>{label}</Text>
      <Text style={{ color: danger ? theme.colors.danger : theme.colors.text, fontSize: 11.5, fontWeight: "700" }}>
        {value}
      </Text>
    </View>
  );
}
