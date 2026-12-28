import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useMemo } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { Button, FadeIn, HeroGradient, Label, Pill, PressScale } from "../components/ui";
import { LevelCard } from "../components/progress";
import { MISSION_MAP } from "../missions/catalog";
import {
  alarmTime,
  clock,
  dateKey,
  formatCountdown,
  greeting,
  longDate,
  nextOccurrence,
  repeatLabel,
  streakFrom,
} from "../lib/time";
import { levelFor } from "../lib/gamification";
import { useTheme } from "../theme";
import type { Alarm, Progress, WakeLog } from "../types";

export function HomeScreen({
  now,
  alarms,
  log,
  progress,
  pro,
  onNew,
  onEdit,
  onToggle,
  onUpgrade,
  onOpenInsights,
  onOpenTimer,
  onOpenSettings,
  onMorningLaunch,
  accountName,
}: {
  now: Date;
  alarms: Alarm[];
  log: WakeLog[];
  progress: Progress;
  pro: boolean;
  onNew: () => void;
  onEdit: (alarm: Alarm) => void;
  onToggle: (alarm: Alarm) => void;
  onUpgrade: () => void;
  onOpenInsights: () => void;
  onOpenTimer: () => void;
  onOpenSettings: () => void;
  onMorningLaunch: () => void;
  accountName?: string;
}) {
  const theme = useTheme();
  const streak = streakFrom(log);
  const active = alarms.filter((alarm) => alarm.enabled);
  const level = levelFor(progress.xp);
  const next = useMemo(() => {
    let best: { alarm: Alarm; at: Date } | null = null;
    for (const alarm of alarms) {
      const at = nextOccurrence(alarm, now);
      if (at && (!best || at.getTime() < best.at.getTime())) best = { alarm, at };
    }
    return best;
  }, [alarms, now]);
  const wokeToday = log[0]?.date === dateKey(now);

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 14 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top bar: who, the date, Pro and the settings door. */}
      <FadeIn>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.accent, fontSize: 9, letterSpacing: 3, fontWeight: "800" }}>
              REWAKEY ALARM
            </Text>
            <Text style={{ color: theme.colors.text, fontSize: 19, fontWeight: "800", marginTop: 3 }}>
              {greeting(now)}
              {accountName ? `, ${accountName.split(" ")[0]}` : ""}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 2 }}>
              {longDate(now)} · Level {level.level} {level.title}
            </Text>
          </View>
          <Pressable
            onPress={onUpgrade}
            style={{
              backgroundColor: pro ? theme.colors.accent : theme.colors.accentSoft,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
            }}
          >
            <Text
              style={{
                color: pro ? theme.colors.accentText : theme.colors.accent,
                fontSize: 9,
                fontWeight: "800",
                letterSpacing: 1.2,
              }}
            >
              {pro ? "PRO" : "UPGRADE"}
            </Text>
          </Pressable>
          <Pressable
            onPress={onOpenSettings}
            accessibilityLabel="Settings"
            testID="settings"
            hitSlop={10}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Ionicons name="settings-outline" size={16} color={theme.colors.text} />
          </Pressable>
        </View>
      </FadeIn>

      {/* Hero: the clock, the next alarm and the two main actions. */}
      <FadeIn delay={40}>
        <HeroGradient>
          <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: 64,
                fontWeight: "800",
                letterSpacing: -3,
                lineHeight: 70,
                fontVariant: ["tabular-nums"],
              }}
            >
              {clock(now)}
            </Text>
            <Text
              style={{
                color: theme.colors.muted,
                fontSize: 16,
                fontWeight: "700",
                marginBottom: 12,
                marginLeft: 6,
                fontVariant: ["tabular-nums"],
              }}
            >
              {String(now.getSeconds()).padStart(2, "0")}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: theme.colors.overlay,
              borderRadius: 16,
              padding: 13,
              marginTop: 8,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.6, fontWeight: "800" }}>
              {next ? "NEXT ALARM" : "NO ALARM SET"}
            </Text>
            {next ? (
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 2 }}>
                <Text style={{ color: theme.colors.text, fontSize: 22, fontWeight: "900", letterSpacing: -0.6 }}>
                  {alarmTime(next.alarm)}
                </Text>
                <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, flex: 1 }}>
                  {next.alarm.label || "Alarm"} · {repeatLabel(next.alarm.days)}
                </Text>
                <Text style={{ color: theme.colors.accent, fontSize: 10.5, fontWeight: "800" }}>
                  {formatCountdown(next.at.getTime() - now.getTime())}
                </Text>
              </View>
            ) : (
              <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, marginTop: 2 }}>
                Tap New alarm to start.
              </Text>
            )}
          </View>

          {/* Morning Launch: wake up, then study in one tap. */}
          <PressScale onPress={onMorningLaunch} style={{ marginTop: 12 }}>
            <LinearGradient
              colors={[theme.colors.accent, theme.colors.accentAlt]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 18,
                padding: 15,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              }}
            >
              <Ionicons name="rocket-outline" size={22} color={theme.colors.accentText} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.accentText, fontSize: 15, fontWeight: "900" }}>
                  Morning Launch
                </Text>
                <Text style={{ color: theme.colors.accentText, fontSize: 10.5, opacity: 0.8 }}>
                  A 25-minute focus block after you wake.
                </Text>
              </View>
              <Text style={{ color: theme.colors.accentText, fontSize: 18, fontWeight: "900" }}>›</Text>
            </LinearGradient>
          </PressScale>

          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
            <Button title="New alarm" testID="new-alarm" onPress={onNew} style={{ flex: 1 }} />
            <Button title="Focus" variant="soft" onPress={onOpenTimer} />
          </View>
        </HeroGradient>
      </FadeIn>

      {/* Level and XP, so progress is visible at a glance. */}
      <FadeIn delay={70}>
        <LevelCard progress={progress} />
      </FadeIn>

      <FadeIn delay={110}>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <MiniCard label="STREAK" value={String(streak)} hint={streak === 1 ? "day" : "days"} />
          <MiniCard
            label="THIS"
            value={String(log.length)}
            hint="wake-ups"
            accent={theme.colors.accent}
          />
        </View>
      </FadeIn>

      <FadeIn delay={130}>
        <View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <Label>Your alarms</Label>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                {active.length} on · {alarms.length} total
              </Text>
              <Pressable onPress={onNew} hitSlop={8}>
                <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>+ New</Text>
              </Pressable>
            </View>
          </View>

          {alarms.length === 0 ? (
            <View
              style={{
                alignItems: "center",
                padding: 28,
                backgroundColor: theme.colors.surface,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: theme.colors.border,
              }}
            >
              <Ionicons name="alarm-outline" size={34} color={theme.colors.muted} />
              <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800", marginTop: 10 }}>
                No alarms yet
              </Text>
              <Text style={{ color: theme.colors.muted, textAlign: "center", marginTop: 4, fontSize: 11.5 }}>
                Make one with a wake-up mission.
              </Text>
              <Button title="Set an alarm" onPress={onNew} style={{ marginTop: 14 }} />
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {[...alarms]
                .sort((a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute))
                .map((alarm, index) => {
                  const on = alarm.enabled;
                  return (
                    <FadeIn key={alarm.id} delay={140 + index * 40}>
                      <PressScale onPress={() => onEdit(alarm)}>
                        <View
                          testID="alarm-row"
                          style={{
                            backgroundColor: theme.colors.surface,
                            borderRadius: 20,
                            padding: 15,
                            borderWidth: 1,
                            borderColor: on ? theme.colors.accentSoft : theme.colors.border,
                            opacity: on ? 1 : 0.6,
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 12,
                          }}
                        >
                          <View
                            style={{
                              width: 4,
                              alignSelf: "stretch",
                              borderRadius: 4,
                              backgroundColor: on ? theme.colors.accent : theme.colors.border,
                            }}
                          />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={{
                                color: theme.colors.text,
                                fontSize: 29,
                                fontWeight: "800",
                                letterSpacing: -1,
                                fontVariant: ["tabular-nums"],
                              }}
                            >
                              {alarmTime(alarm)}
                            </Text>
                            <Text style={{ color: theme.colors.textSoft, fontSize: 12, marginTop: 1 }}>
                              {alarm.label || "Alarm"} · {repeatLabel(alarm.days)}
                            </Text>
                            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
                              {alarm.missions.slice(0, 5).map((mission) => (
                                <View
                                  key={mission}
                                  style={{
                                    backgroundColor: theme.colors.accentSoft,
                                    borderRadius: 999,
                                    paddingHorizontal: 9,
                                    paddingVertical: 4,
                                  }}
                                >
                                  <Text style={{ color: theme.colors.textSoft, fontSize: 10, fontWeight: "700" }}>
                                    {MISSION_MAP[mission].emoji} {MISSION_MAP[mission].name}
                                  </Text>
                                </View>
                              ))}
                              {alarm.loud ? <Pill tone="accent">Loud</Pill> : null}
                              {alarm.wakeCheck ? <Pill tone="accent">Check +{alarm.checkDelay}m</Pill> : null}
                              {alarm.snoozeLimit === 0 ? <Pill tone="danger">No snooze</Pill> : null}
                            </View>
                          </View>
                          <Switch
                            testID="alarm-switch"
                            value={on}
                            onValueChange={() => onToggle(alarm)}
                            trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
                            thumbColor={on ? theme.colors.accentText : theme.colors.muted}
                          />
                        </View>
                      </PressScale>
                    </FadeIn>
                  );
                })}
            </View>
          )}
        </View>
      </FadeIn>

      <FadeIn delay={170}>
        <PressScale onPress={onOpenInsights}>
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 20,
              padding: 15,
              borderWidth: 1,
              borderColor: theme.colors.border,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 14 }}>
                {wokeToday ? "Morning report ready" : "See your morning report"}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 2 }}>
                Streak, score and this week.
              </Text>
            </View>
            <Text style={{ color: theme.colors.accent, fontSize: 18 }}>→</Text>
          </View>
        </PressScale>
      </FadeIn>
    </ScrollView>
  );
}

function MiniCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: string;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.colors.surface,
        borderRadius: 20,
        padding: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
      }}
    >
      <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.4, fontWeight: "800" }}>
        {label}
      </Text>
      <Text style={{ color: accent ?? theme.colors.text, fontSize: 24, fontWeight: "800", marginTop: 4 }}>
        {value}{" "}
        <Text style={{ fontSize: 11, color: theme.colors.muted, fontWeight: "600" }}>{hint}</Text>
      </Text>
    </View>
  );
}
