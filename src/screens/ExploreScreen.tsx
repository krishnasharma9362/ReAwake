import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Card, Label, PressScale, ScreenHeader } from "../components/ui";
import { Reveal } from "../components/motion";
import { MissionPreview } from "../components/MissionPreview";
import {
  MISSIONS,
  MISSION_CATEGORIES,
  missionsByCategory,
  type MissionInfo,
} from "../missions/catalog";
import { mix, useTheme } from "../theme";

export type ExploreTool = "focus" | "sleep" | "school";

const TOOLS: {
  id: ExploreTool;
  emoji: string;
  title: string;
  line: string;
  colours: [string, string];
}[] = [
  { id: "focus", emoji: "⏳", title: "Focus", line: "Deep work blocks", colours: ["#5B4BF5", "#9C6BFF"] },
  { id: "sleep", emoji: "🌙", title: "Sleep", line: "Calm soundscapes", colours: ["#0E7C9B", "#3FC9C1"] },
  { id: "school", emoji: "🎒", title: "Classes", line: "Timetable alerts", colours: ["#D9603B", "#F2A65A"] },
];

/** One colour family per mission group, so the grid reads at a glance. */
const CATEGORY_COLOUR: Record<string, string> = {
  "Math & Logic": "#5B4BF5",
  Memory: "#C2418A",
  "Body & Movement": "#E2603C",
  Focus: "#0E8C7F",
};

export function ExploreScreen({
  pro,
  onTool,
  onUpgrade,
}: {
  pro: boolean;
  onTool: (tool: ExploreTool) => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState<MissionInfo | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Explore" subtitle="Missions, focus and sleep." />

        <View style={{ flexDirection: "row", gap: 10 }}>
          {TOOLS.map((tool, index) => (
            <Reveal key={tool.id} delay={index * 60} style={{ flex: 1 }}>
              <PressScale onPress={() => onTool(tool.id)} testID={`tool-${tool.id}`}>
                <LinearGradient
                  colors={tool.colours}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{ borderRadius: 20, padding: 13, gap: 9, minHeight: 118 }}
                >
                  <Text style={{ fontSize: 25 }}>{tool.emoji}</Text>
                  <Text style={{ color: "#FFFFFF", fontSize: 15, fontWeight: "900" }}>{tool.title}</Text>
                  <Text style={{ color: "rgba(255,255,255,0.86)", fontSize: 10.5 }}>{tool.line}</Text>
                </LinearGradient>
              </PressScale>
            </Reveal>
          ))}
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ color: theme.colors.text, fontSize: 17, fontWeight: "900", flex: 1 }}>
            Missions
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>{MISSIONS.length} games</Text>
        </View>

        {!pro ? (
          <Pressable onPress={onUpgrade} testID="explore-pro">
            <LinearGradient
              colors={[mix(theme.colors.accent, theme.colors.bg, 0.15), theme.colors.surface]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 16,
                padding: 12,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                borderWidth: 1,
                borderColor: theme.colors.border,
              }}
            >
              <Text style={{ fontSize: 18 }}>✨</Text>
              <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800", flex: 1 }}>
                Stack up to 5 missions with Pro
              </Text>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.accent} />
            </LinearGradient>
          </Pressable>
        ) : null}

        {MISSION_CATEGORIES.map((category, section) => {
          const colour = CATEGORY_COLOUR[category.name] ?? theme.colors.accent;
          const tintBg = mix(theme.colors.surface, colour, theme.colors.isDark ? 0.16 : 0.10);
          return (
            <Reveal key={category.name} delay={section * 40} style={{ gap: 9 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <Text style={{ fontSize: 16 }}>{category.icon}</Text>
                <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "900", flex: 1 }}>
                  {category.name}
                </Text>
                <View
                  style={{
                    width: 22,
                    height: 4,
                    borderRadius: 2,
                    backgroundColor: colour,
                  }}
                />
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 9 }}>
                {missionsByCategory(category.name).map((mission) => (
                  <PressScale
                    key={mission.id}
                    onPress={() => setOpen(mission)}
                    testID={`mission-${mission.id}`}
                    style={{ width: "47%", flexGrow: 1 }}
                  >
                    <View
                      style={{
                        backgroundColor: tintBg,
                        borderRadius: 18,
                        borderWidth: 1,
                        borderColor: mix(colour, theme.colors.bg, 0.62),
                        padding: 12,
                        gap: 7,
                        minHeight: 104,
                      }}
                    >
                      <View
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 12,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: colour,
                        }}
                      >
                        <Text style={{ fontSize: 17 }}>{mission.emoji}</Text>
                      </View>
                      <Text
                        style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}
                        numberOfLines={1}
                      >
                        {mission.name}
                      </Text>
                      <Text style={{ color: theme.colors.muted, fontSize: 10 }} numberOfLines={1}>
                        {mission.tag}
                      </Text>
                    </View>
                  </PressScale>
                ))}
              </View>
            </Reveal>
          );
        })}

        <Card style={{ gap: 5 }}>
          <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
            Finish one to stop the alarm
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>Tap any mission to try it.</Text>
        </Card>
      </ScrollView>

      <Modal visible={open !== null} animationType="slide" transparent onRequestClose={() => setOpen(null)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
          <View
            style={{
              backgroundColor: theme.colors.bg,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderTopWidth: 1,
              borderColor: theme.colors.border,
              padding: 20,
              paddingBottom: 30,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    CATEGORY_COLOUR[open ? categoryName(open) : ""] ?? theme.colors.accent,
                }}
              >
                <Text style={{ fontSize: 20 }}>{open?.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 19, fontWeight: "900" }}>
                  {open?.name}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 2 }}>
                  {open?.tag} mission
                </Text>
              </View>
              <Pressable onPress={() => setOpen(null)} hitSlop={12} accessibilityLabel="Close">
                <Ionicons name="close" size={22} color={theme.colors.muted} />
              </Pressable>
            </View>
            {open ? <MissionPreview id={open.id} /> : null}
            <Text style={{ color: theme.colors.textSoft, fontSize: 12.5, lineHeight: 18 }}>
              {open?.how}
            </Text>
            <Pressable
              onPress={() => setOpen(null)}
              style={{
                paddingVertical: 13,
                borderRadius: 14,
                backgroundColor: theme.colors.accent,
                alignItems: "center",
              }}
            >
              <Text style={{ color: theme.colors.accentText, fontSize: 14, fontWeight: "800" }}>
                Close
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function categoryName(mission: MissionInfo): string {
  return missionCategoryOf(mission);
}

function missionCategoryOf(mission: MissionInfo): string {
  if (mission.tag === "Logic") return "Math & Logic";
  if (mission.tag === "Memory") return "Memory";
  if (mission.tag === "Body") return "Body & Movement";
  return "Focus";
}
