import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Label } from "../components/ui";
import { BadgeGrid, LevelCard, QuestList } from "../components/progress";
import { Leaderboard } from "./Leaderboard";
import { MISSION_MAP } from "../missions/catalog";
import {
  alarmTime,
  dateKey,
  formatCountdown,
  nextOccurrence,
  pad,
  streakFrom,
} from "../lib/time";
import { useTheme } from "../theme";
import type { Account, Alarm, FocusEntry, MissionId, Progress, WakeLog } from "../types";

const DAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];

function minutesOf(entry: WakeLog): number {
  const at = new Date(entry.at);
  return at.getHours() * 60 + at.getMinutes();
}

function clockOf(minutes: number): string {
  return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
}

/** Longest run of days with a wake-up. */
function bestStreakFrom(log: WakeLog[]): number {
  const days = Array.from(new Set(log.map((entry) => entry.date))).sort();
  let best = 0;
  let run = 0;
  let last: number | null = null;
  for (const day of days) {
    const at = new Date(`${day}T00:00:00`).getTime();
    run = last !== null && at - last === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
    last = at;
  }
  return best;
}

export function InsightsScreen({
  log,
  alarms,
  focusLog = [],
  progress,
  accountName = "You",
  account,
}: {
  log: WakeLog[];
  alarms: Alarm[];
  focusLog?: FocusEntry[];
  progress: Progress;
  accountName?: string;
  account?: Account | null;
}) {
  const theme = useTheme();
  const [boardOpen, setBoardOpen] = useState(false);
  const now = new Date();
  const streak = streakFrom(log);
  const best = bestStreakFrom(log);
  const today = dateKey(now);
  const todayEntry = log.find((entry) => entry.date === today) ?? null;

  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setDate(now.getDate() - (6 - index));
    const key = dateKey(day);
    const entry = log.find((item) => item.date === key) ?? null;
    return {
      key,
      label: DAY_LETTER[day.getDay()],
      entry,
      planned:
        alarms.some((alarm) => alarm.enabled && (alarm.days.length === 0 || alarm.days.includes(day.getDay()))) ||
        false,
    };
  });

  const weekHits = days.filter((day) => day.entry).length;
  const plannedDays = days.filter((day) => day.planned).length;
  const planRate = plannedDays === 0 ? null : Math.round((weekHits / plannedDays) * 100);

  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 7);
  const twoWeeksAgo = new Date(now);
  twoWeeksAgo.setDate(now.getDate() - 14);
  const lastWeekKey = dateKey(weekAgo);
  const twoWeeksKey = dateKey(twoWeeksAgo);
  const lastWeekHits = log.filter((entry) => entry.date > twoWeeksKey && entry.date <= lastWeekKey).length;
  const trend = weekHits - lastWeekHits;

  const weekLog = log.filter((entry) => entry.date > lastWeekKey);
  const avgMinutes =
    weekLog.length > 0
      ? Math.round(weekLog.reduce((sum, entry) => sum + minutesOf(entry), 0) / weekLog.length)
      : null;
  const earliest = weekLog.length > 0 ? Math.min(...weekLog.map(minutesOf)) : null;

  const missionCounts = new Map<MissionId, number>();
  log.forEach((entry) => {
    entry.missions.forEach((mission) => {
      missionCounts.set(mission, (missionCounts.get(mission) ?? 0) + 1);
    });
  });
  const topMission = Array.from(missionCounts.entries()).sort((a, b) => b[1] - a[1])[0] ?? null;

  const upcoming = alarms
    .map((alarm) => ({ alarm, at: nextOccurrence(alarm, now) }))
    .filter((item): item is { alarm: Alarm; at: Date } => item.at !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];

  const advice: string[] = [];
  if (!todayEntry) advice.push("Today has no wake-up yet. Finish a mission to mark the day done.");
  if (planRate !== null && planRate < 70) advice.push("Your plan coverage is low. Keep the alarms on for the days you pick.");
  if (weekLog.length === 0) advice.push("Set one alarm for tomorrow morning. One alarm is enough to start.");
  if (topMission) advice.push(`You finish ${MISSION_MAP[topMission[0]]?.name ?? "a mission"} most. Add a harder one for heavy mornings.`);
  if (avgMinutes !== null && avgMinutes > 7 * 60 + 30) advice.push("You get up late on average. Try moving the alarm 15 minutes earlier.");
  if (advice.length === 0) advice.push("Good run. Keep the same alarms for next week.");

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "800" }}>Morning report</Text>
          <Text style={{ color: theme.colors.muted, fontSize: 13, marginTop: 4 }}>
            Your wake-ups, week by week.
          </Text>
        </View>
        <Pressable
          onPress={() => setBoardOpen(true)}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            paddingHorizontal: 11,
            paddingVertical: 7,
            borderRadius: 999,
            backgroundColor: theme.colors.accentSoft,
            borderWidth: 1,
            borderColor: theme.colors.accent,
          }}
        >
          <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
            🏆 Leaderboard
          </Text>
        </Pressable>
      </View>

      {/* Today */}
      <View
        style={{
          borderRadius: 18,
          padding: 16,
          backgroundColor: todayEntry ? theme.colors.accentSoft : theme.colors.surface,
          borderWidth: 1,
          borderColor: todayEntry ? theme.colors.accent : theme.colors.border,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
        }}
      >
        <Text style={{ fontSize: 30 }}>{todayEntry ? "🌅" : "😴"}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "800" }}>
            {todayEntry ? `Up at ${clockOf(minutesOf(todayEntry))}` : "Not up yet today"}
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 12, marginTop: 2 }}>
            {todayEntry
              ? `${todayEntry.missions.length} mission${todayEntry.missions.length === 1 ? "" : "s"} done`
              : upcoming
                ? `Next alarm ${alarmTime(upcoming.alarm)} · in ${formatCountdown(upcoming.at.getTime() - now.getTime())}`
                : "No alarm is on. Turn one on for tomorrow."}
          </Text>
        </View>
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Stat label="Current streak" value={`${streak}d`} hint={streak === 1 ? "day" : "days"} />
        <Stat label="Best streak" value={`${best}d`} hint={best === 1 ? "day" : "days"} />
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Stat label="This week" value={String(weekHits)} hint="wake-ups" />
        <Stat
          label="Plan met"
          value={planRate === null ? "—" : `${planRate}%`}
          hint={plannedDays === 0 ? "no plan yet" : `${weekHits} of ${plannedDays} days`}
        />
      </View>

      <LevelCard progress={progress} />
      <QuestList progress={progress} />

      <View style={{ gap: 10 }}>
        <Label>Achievements</Label>
        <BadgeGrid progress={progress} />
      </View>

      {/* Last 7 days with the time you got up */}
      <View style={{ gap: 10 }}>
        <Label>Last 7 days</Label>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            backgroundColor: theme.colors.surface,
            borderRadius: 20,
            padding: 14,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          {days.map((day) => (
            <View key={day.key} style={{ alignItems: "center", gap: 6 }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: day.entry ? theme.colors.accent : theme.colors.ringTrack,
                  borderWidth: day.planned && !day.entry ? 1 : 0,
                  borderColor: theme.colors.muted,
                }}
              >
                <Text
                  style={{
                    color: day.entry ? theme.colors.accentText : theme.colors.muted,
                    fontSize: 12,
                    fontWeight: "800",
                  }}
                >
                  {day.entry ? "✓" : day.planned ? "·" : ""}
                </Text>
              </View>
              <Text style={{ color: theme.colors.muted, fontSize: 10 }}>{day.label}</Text>
              <Text style={{ color: theme.colors.textSoft, fontSize: 9, fontWeight: "700" }}>
                {day.entry ? clockOf(minutesOf(day.entry)) : "—"}
              </Text>
            </View>
          ))}
        </View>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          {trend === 0
            ? "Same as last week."
            : trend > 0
              ? `${trend} more wake-up${trend === 1 ? "" : "s"} than last week. Keep it up.`
              : `${Math.abs(trend)} fewer wake-up${Math.abs(trend) === 1 ? "" : "s"} than last week.`}
        </Text>
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Stat label="Avg wake time" value={avgMinutes === null ? "—" : clockOf(avgMinutes)} hint="this week" />
        <Stat label="Earliest" value={earliest === null ? "—" : clockOf(earliest)} hint="this week" />
      </View>

      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: theme.colors.border,
          padding: 14,
          gap: 4,
        }}
      >
        <Label>Most used mission</Label>
        <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800", marginTop: 2 }}>
          {topMission
            ? `${MISSION_MAP[topMission[0]]?.emoji ?? "✅"} ${MISSION_MAP[topMission[0]]?.name ?? "Mission"} · ${topMission[1]}×`
            : "No mission yet"}
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          {upcoming
            ? `Next alarm: ${alarmTime(upcoming.alarm)} · ${upcoming.alarm.label || "Alarm"}`
            : "No alarm is on right now."}
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <Label>What to do next</Label>
        {advice.slice(0, 3).map((tip) => (
          <View
            key={tip}
            style={{ backgroundColor: theme.colors.bgAlt, borderRadius: 14, padding: 12 }}
          >
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>{tip}</Text>
          </View>
        ))}
      </View>

              <Leaderboard
          visible={boardOpen}
          log={log}
          focusLog={focusLog}
          alarms={alarms}
          name={accountName}
          account={account}
          onClose={() => setBoardOpen(false)}
        />

      <View style={{ gap: 10 }}>
        <Label>Recent wake-ups</Label>
        {log.length === 0 ? (
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 20,
              padding: 20,
              alignItems: "center",
            }}
          >
            <Text style={{ fontSize: 32 }}>🌅</Text>
            <Text style={{ color: theme.colors.text, fontWeight: "700", marginTop: 8 }}>
              Nothing here yet
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 12, marginTop: 4, textAlign: "center" }}>
              Finish a mission and your first wake-up lands here.
            </Text>
          </View>
        ) : (
          log.slice(0, 6).map((entry) => {
            const at = new Date(entry.at);
            return (
              <View
                key={`${entry.date}-${entry.at}`}
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 16,
                  padding: 14,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.text, fontWeight: "800" }}>
                    {entry.missions.map((mission) => MISSION_MAP[mission]?.emoji ?? "✅").join(" ")}{" "}
                    {entry.missions.length} mission{entry.missions.length === 1 ? "" : "s"}
                  </Text>
                  <Text style={{ color: theme.colors.muted, fontSize: 12, marginTop: 2 }}>
                    {at.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                  </Text>
                </View>
                <Text style={{ color: theme.colors.accent, fontWeight: "800", fontSize: 16 }}>
                  {pad(at.getHours())}:{pad(at.getMinutes())}
                </Text>
              </View>
            );
          })
        )}
      </View>
    </ScrollView>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.surface,
        borderRadius: 14,
        padding: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
      }}
    >
      <Label>{label}</Label>
      <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900", marginTop: 4 }}>
        {value}
      </Text>
      {hint ? <Text style={{ color: theme.colors.muted, fontSize: 10, marginTop: 1 }}>{hint}</Text> : null}
    </View>
  );
}
