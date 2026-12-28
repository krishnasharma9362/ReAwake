import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Card, Label, ScreenHeader } from "../components/ui";
import { MissionPreview } from "../components/MissionPreview";
import {
  MISSIONS,
  MISSION_CATEGORIES,
  missionsByCategory,
  type MissionInfo,
} from "../missions/catalog";
import { useTheme } from "../theme";

export type ExploreTool = "focus" | "sleep" | "school";

const TOOLS: { id: ExploreTool; icon: keyof typeof Ionicons.glyphMap; title: string; line: string }[] = [
  { id: "focus", icon: "hourglass-outline", title: "Focus timer", line: "Pomodoro and deep work blocks." },
  { id: "sleep", icon: "moon-outline", title: "Sleep sounds", line: "Calm tracks with a sleep timer." },
  { id: "school", icon: "school-outline", title: "Timetable", line: "Class reminders before each period." },
];

/**
 * Explore holds the missions and the three focus tools. Every card opens a
 * real screen; nothing here is a placeholder.
 */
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
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Explore" subtitle="Missions and focus tools." />

        <View style={{ flexDirection: "row", gap: 10 }}>
          {TOOLS.map((tool) => (
            <Pressable
              key={tool.id}
              onPress={() => onTool(tool.id)}
              testID={`tool-${tool.id}`}
              accessibilityRole="button"
              style={({ pressed }) => ({
                flex: 1,
                backgroundColor: theme.colors.surface,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: theme.colors.border,
                padding: 12,
                gap: 8,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.colors.accentSoft,
                }}
              >
                <Ionicons name={tool.icon} size={18} color={theme.colors.accent} />
              </View>
              <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800" }}>
                {tool.title}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 14 }}>
                {tool.line}
              </Text>
            </Pressable>
          ))}
        </View>

        <Card style={{ gap: 4 }}>
          <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
            {MISSIONS.length} wake-up missions
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 11.5, lineHeight: 16 }}>
            Finish one to stop the alarm. Tap a mission to try it.
          </Text>
        </Card>

        {MISSION_CATEGORIES.map((category) => (
          <View key={category.name} style={{ gap: 8 }}>
            <Label>{category.name}</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {missionsByCategory(category.name).map((mission) => (
                <Pressable
                  key={mission.id}
                  onPress={() => setOpen(mission)}
                  testID={`mission-${mission.id}`}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    width: "48%",
                    flexGrow: 1,
                    backgroundColor: theme.colors.surface,
                    borderRadius: 16,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    padding: 12,
                    gap: 4,
                    opacity: pressed ? 0.85 : 1,
                  })}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons
                      name={mission.sensor ? "phone-portrait-outline" : "sparkles-outline"}
                      size={13}
                      color={theme.colors.accent}
                    />
                    <Text style={{ color: theme.colors.muted, fontSize: 9.5, fontWeight: "800", letterSpacing: 0.6 }}>
                      {mission.tag.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
                    {mission.name}
                  </Text>
                  <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 14 }} numberOfLines={2}>
                    {mission.how}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}

        {!pro ? (
          <Card style={{ gap: 8 }}>
            <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "800" }}>
              More missions with Pro
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
              Stack up to five missions on one alarm.
            </Text>
            <Pressable
              onPress={onUpgrade}
              accessibilityRole="button"
              style={{
                alignSelf: "flex-start",
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                backgroundColor: theme.colors.accent,
              }}
            >
              <Text style={{ color: theme.colors.accentText, fontSize: 11.5, fontWeight: "900" }}>
                See Pro
              </Text>
            </Pressable>
          </Card>
        ) : null}
      </ScrollView>

      <Modal visible={open !== null} animationType="slide" transparent onRequestClose={() => setOpen(null)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
          <View
            style={{
              backgroundColor: theme.colors.bg,
              borderTopLeftRadius: 26,
              borderTopRightRadius: 26,
              borderTopWidth: 1,
              borderColor: theme.colors.border,
              padding: 20,
              paddingBottom: 30,
              gap: 12,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 19, fontWeight: "900" }}>
                  {open?.name}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 2 }}>
                  {open?.tag} mission{open?.sensor ? " · uses a phone sensor" : ""}
                </Text>
              </View>
              <Pressable onPress={() => setOpen(null)} hitSlop={12} accessibilityLabel="Close">
                <Ionicons name="close" size={22} color={theme.colors.muted} />
              </Pressable>
            </View>
            {open ? <MissionPreview id={open.id} /> : null}
            <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 19 }}>{open?.how}</Text>
            <Pressable
              onPress={() => setOpen(null)}
              style={{
                paddingVertical: 13,
                borderRadius: 14,
                backgroundColor: theme.colors.accent,
                alignItems: "center",
              }}
            >
              <Text style={{ color: theme.colors.accentText, fontSize: 14, fontWeight: "800" }}>Close</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}
