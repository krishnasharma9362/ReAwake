import { Text, View } from "react-native";
import { useTheme } from "../theme";
import { BADGES, DAILY_QUESTS, levelFor, questClaimed, questValue } from "../lib/gamification";
import type { Progress } from "../types";
import { Label } from "./ui";

/** Level, XP bar and badge count. Used on Home and in the report. */
export function LevelCard({ progress }: { progress: Progress }) {
  const theme = useTheme();
  const level = levelFor(progress.xp);
  const badges = progress.badges.length;

  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.accentSoft,
            borderWidth: 1,
            borderColor: theme.colors.accent,
          }}
        >
          <Text style={{ color: theme.colors.accent, fontSize: 18, fontWeight: "900" }}>
            {level.level}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.6, fontWeight: "800" }}>
            LEVEL {level.level}
          </Text>
          <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "800", marginTop: 1 }}>
            {level.title}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: theme.colors.text, fontSize: 17, fontWeight: "900" }}>
            {progress.xp}
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 9, fontWeight: "700" }}>XP</Text>
        </View>
      </View>

      <View
        style={{
          height: 8,
          borderRadius: 999,
          backgroundColor: theme.colors.ringTrack,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${Math.round(level.pct * 100)}%`,
            height: "100%",
            borderRadius: 999,
            backgroundColor: theme.colors.accent,
          }}
        />
      </View>

      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
          {level.into} / {level.need} XP to level {level.level + 1}
        </Text>
        <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800" }}>
          🏅 {badges} / {BADGES.length} badges
        </Text>
      </View>
    </View>
  );
}

/** The four daily quests with today's progress. */
export function QuestList({
  progress,
  compact,
}: {
  progress: Progress;
  compact?: boolean;
}) {
  const theme = useTheme();
  const quests = compact ? DAILY_QUESTS.slice(0, 3) : DAILY_QUESTS;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Label>Daily quests</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
          {DAILY_QUESTS.filter((quest) => questClaimed(progress, quest.id)).length} /{" "}
          {DAILY_QUESTS.length} done
        </Text>
      </View>
      {quests.map((quest) => {
        const value = Math.min(quest.target, questValue(progress, quest.id));
        const done = questClaimed(progress, quest.id);
        return (
          <View
            key={quest.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              padding: 11,
              borderRadius: 14,
              backgroundColor: done ? theme.colors.accentSoft : theme.colors.surface,
              borderWidth: 1,
              borderColor: done ? theme.colors.accent : theme.colors.border,
            }}
          >
            <Text style={{ fontSize: 16 }}>{done ? "✅" : quest.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "700" }}>
                {quest.title}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10, marginTop: 1 }}>
                {done
                  ? `Done · +${quest.xp} XP`
                  : `${Math.floor(value)} / ${quest.target}${quest.unit ? ` ${quest.unit}` : ""} · +${quest.xp} XP`}
              </Text>
            </View>
            <View
              style={{
                width: 54,
                height: 6,
                borderRadius: 999,
                backgroundColor: theme.colors.ringTrack,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${Math.round((value / quest.target) * 100)}%`,
                  height: "100%",
                  backgroundColor: done ? theme.colors.accent : theme.colors.accentAlt,
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Every badge, earned or still locked. */
export function BadgeGrid({ progress }: { progress: Progress }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {BADGES.map((badge) => {
        const earned = progress.badges.includes(badge.id);
        return (
          <View
            key={badge.id}
            style={{
              width: "31%",
              minWidth: 92,
              flexGrow: 1,
              alignItems: "center",
              gap: 4,
              paddingVertical: 12,
              paddingHorizontal: 6,
              borderRadius: 16,
              backgroundColor: earned ? theme.colors.accentSoft : theme.colors.surface,
              borderWidth: 1,
              borderColor: earned ? theme.colors.accent : theme.colors.border,
              opacity: earned ? 1 : 0.55,
            }}
          >
            <Text style={{ fontSize: 22 }}>{earned ? badge.icon : "🔒"}</Text>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: 10.5,
                fontWeight: "800",
                textAlign: "center",
              }}
            >
              {badge.name}
            </Text>
            <Text
              style={{
                color: theme.colors.muted,
                fontSize: 9,
                textAlign: "center",
                lineHeight: 12,
              }}
            >
              {badge.hint}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
