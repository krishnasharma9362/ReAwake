import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TimeWheel } from "../components/Wheel";
import { MissionPreview } from "../components/MissionPreview";
import { MISSIONS, missionLimit, type MissionInfo } from "../missions/catalog";
import { previewSound } from "../lib/sound";
import { SOUND_CATEGORIES, soundsByCategory, soundLocked, soundName } from "../lib/sounds";
import { repeatLabel } from "../lib/time";
import { useTheme } from "../theme";
import type { Alarm, MissionId, SoundId } from "../types";

const STEPS = ["Time", "Repeat", "Mission", "Music", "Set"] as const;

const REPEAT_PRESETS: { label: string; days: number[] }[] = [
  { label: "Once", days: [] },
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
];

/**
 * First-run walkthrough. It asks one thing at a time, so the first alarm takes
 * a few taps instead of a long form.
 */
export function Onboarding({
  pro,
  onDone,
  onSkip,
  onUpgrade,
}: {
  pro: boolean;
  onDone: (alarm: Alarm) => void;
  onSkip: () => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [mission, setMission] = useState<MissionId>("math");
  const [sound, setSound] = useState<SoundId>("forestRain");
  const [category, setCategory] = useState(SOUND_CATEGORIES[3]);
  const [label, setLabel] = useState("");
  const [missionInfo, setMissionInfo] = useState<MissionInfo | null>(null);

  const limit = missionLimit(pro);
  const tracks = soundsByCategory(category).filter((item) => item.id !== "rain");

  const pick = (id: SoundId) => {
    if (soundLocked(id, pro)) {
      onUpgrade();
      return;
    }
    setSound(id);
    previewSound(id);
  };

  const finish = () => {
    onDone({
      id: `alarm-${Date.now().toString(36)}`,
      hour,
      minute,
      label: label.trim() || "My alarm",
      days,
      enabled: true,
      sound,
      missions: [mission],
      difficulty: 2,
      snoozeMin: 5,
      snoozeLimit: 2,
      ramp: true,
      loud: false,
      wakeCheck: true,
      checkDelay: 3,
      wakeQuote: "q1",
    });
  };

  const next = () => (step < STEPS.length - 1 ? setStep(step + 1) : finish());

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom", "left", "right"]}>
        <View style={{ paddingHorizontal: 20, paddingTop: 10, gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: theme.colors.accent, fontSize: 10, letterSpacing: 2.4, fontWeight: "800" }}>
              LET US SET YOUR FIRST ALARM
            </Text>
            <Pressable onPress={onSkip} hitSlop={10}>
              <Text style={{ color: theme.colors.muted, fontSize: 12 }}>Skip</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {STEPS.map((name, index) => (
              <View
                key={name}
                style={{
                  flex: 1,
                  height: 3,
                  borderRadius: 999,
                  backgroundColor: index <= step ? theme.colors.accent : theme.colors.surfaceAlt,
                }}
              />
            ))}
          </View>
          <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 2 }}>
            Step {step + 1} of {STEPS.length} · {STEPS[step]}
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 30 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {step === 0 ? (
            <View style={{ alignItems: "center", gap: 10 }}>
              <Text style={heading(theme)}>What time do you want to wake up?</Text>
              <Text style={sub(theme)}>Turn the wheels, or tap the time to type it.</Text>
              <View style={{ marginTop: 6 }}>
                <TimeWheel
                  hour={hour}
                  minute={minute}
                  onChange={(h, m) => {
                    setHour(h);
                    setMinute(m);
                  }}
                />
              </View>
            </View>
          ) : null}

          {step === 1 ? (
            <View style={{ gap: 10 }}>
              <Text style={heading(theme)}>How often?</Text>
              <Text style={sub(theme)}>You can change this later.</Text>
              {REPEAT_PRESETS.map((item) => {
                const selected = item.days.join() === days.join();
                return (
                  <Pressable
                    key={item.label}
                    onPress={() => setDays(item.days)}
                    style={optionStyle(theme, selected)}
                  >
                    <Text style={optionText(theme, selected)}>{item.label}</Text>
                    <Text style={{ color: selected ? theme.colors.accentText : theme.colors.muted, fontSize: 12 }}>
                      {selected ? "✓" : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {step === 2 ? (
            <View style={{ gap: 10 }}>
              <Text style={heading(theme)}>Pick a wake-up mission</Text>
              <Text style={sub(theme)}>
                You must finish it to stop the alarm. Free plan: {limit} mission. {MISSIONS.length}{" "}
                games in total.
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {MISSIONS.map((item) => {
                  const selected = mission === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setMissionInfo(item)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        borderRadius: 999,
                        backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text style={{ fontSize: 14 }}>{item.emoji}</Text>
                      <Text
                        style={{
                          color: selected ? theme.colors.accentText : theme.colors.textSoft,
                          fontSize: 12,
                          fontWeight: "700",
                        }}
                      >
                        {item.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={{ gap: 10 }}>
              <Text style={heading(theme)}>Choose your wake sound</Text>
              <Text style={sub(theme)}>Lo-fi, soft and nature tracks. Tap to hear one.</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {SOUND_CATEGORIES.map((name) => {
                  const selected = category === name;
                  return (
                    <Pressable
                      key={name}
                      onPress={() => setCategory(name)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? theme.colors.accentText : theme.colors.textSoft,
                          fontSize: 11,
                          fontWeight: "700",
                        }}
                      >
                        {name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={{ gap: 6 }}>
                {tracks.map((item) => {
                  const selected = sound === item.id;
                  const locked = soundLocked(item.id, pro);
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => pick(item.id)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingVertical: 9,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                        opacity: locked ? 0.6 : 1,
                      }}
                    >
                      <Text style={{ fontSize: 13 }}>{selected ? "🔊" : "♪"}</Text>
                      <Text
                        style={{
                          flex: 1,
                          color: selected ? theme.colors.accent : theme.colors.text,
                          fontSize: 13,
                          fontWeight: "700",
                        }}
                      >
                        {item.name}
                      </Text>
                      <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                        {locked ? "🔒 PRO" : item.hint}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {!pro ? (
                <Pressable onPress={onUpgrade} style={{ paddingVertical: 8 }}>
                  <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "800" }}>
                    Get Pro for all 20 calm tracks and every mission →
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {step === 4 ? (
            <View style={{ gap: 12 }}>
              <Text style={heading(theme)}>Ready. name your alarm.</Text>
              <TextInput
                value={label}
                onChangeText={setLabel}
                placeholder="Morning run"
                placeholderTextColor={theme.colors.muted}
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  fontSize: 14,
                }}
              />
              <View
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  padding: 14,
                  gap: 6,
                }}
              >
                {[
                  ["Time", `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`],
                  ["Repeat", repeatLabel(days)],
                  ["Mission", `${MISSIONS.find((item) => item.id === mission)?.emoji} ${MISSIONS.find((item) => item.id === mission)?.name}`],
                  ["Sound", soundName(sound)],
                ].map(([key, value]) => (
                  <View key={key} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: theme.colors.muted, fontSize: 12 }}>{key}</Text>
                    <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>{value}</Text>
                  </View>
                ))}
              </View>
              <Text style={sub(theme)}>
                You can add more missions, a wake-up check and snooze rules in the alarm editor.
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Mission demo. The user sees how it works, then picks it in one tap. */}
        <Modal
          visible={missionInfo !== null}
          animationType="fade"
          transparent
          onRequestClose={() => setMissionInfo(null)}
        >
          <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
            <View
              style={{
                backgroundColor: theme.colors.bg,
                borderTopLeftRadius: 26,
                borderTopRightRadius: 26,
                borderTopWidth: 1,
                borderColor: theme.colors.border,
                padding: 20,
                paddingBottom: 32,
                gap: 12,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ fontSize: 26 }}>{missionInfo?.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 19, fontWeight: "900" }}>
                    {missionInfo?.name}
                  </Text>
                  <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                    {missionInfo?.tag} mission
                    {missionInfo?.sensor ? " · uses a phone sensor" : ""}
                  </Text>
                </View>
                <Pressable onPress={() => setMissionInfo(null)} hitSlop={12}>
                  <Text style={{ color: theme.colors.muted, fontSize: 22 }}>×</Text>
                </Pressable>
              </View>

              {missionInfo ? <MissionPreview id={missionInfo.id} /> : null}

              <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 20 }}>
                {missionInfo?.how}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                The alarm stops only when you finish this mission.
              </Text>

              <Pressable
                onPress={() => {
                  if (!missionInfo) return;
                  setMission(missionInfo.id);
                  setMissionInfo(null);
                }}
                style={{
                  paddingVertical: 14,
                  borderRadius: 14,
                  backgroundColor: theme.colors.accent,
                  alignItems: "center",
                }}
              >
                <Text style={{ color: theme.colors.accentText, fontSize: 14, fontWeight: "800" }}>
                  {missionInfo && mission === missionInfo.id ? "Keep this mission" : "Use this mission"}
                </Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <View
          style={{
            flexDirection: "row",
            gap: 10,
            paddingHorizontal: 20,
            paddingBottom: 10,
            paddingTop: 8,
          }}
        >
          {step > 0 ? (
            <Pressable
              onPress={() => setStep(step - 1)}
              style={{
                paddingVertical: 14,
                paddingHorizontal: 20,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: theme.colors.border,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: theme.colors.textSoft, fontSize: 14, fontWeight: "700" }}>Back</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={next}
            style={{
              flex: 1,
              paddingVertical: 14,
              borderRadius: 14,
              backgroundColor: theme.colors.accent,
              alignItems: "center",
            }}
          >
            <Text style={{ color: theme.colors.accentText, fontSize: 14, fontWeight: "800" }}>
              {step === STEPS.length - 1 ? "Set my alarm" : "Next"}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

function heading(theme: ReturnType<typeof useTheme>) {
  return {
    color: theme.colors.text,
    fontSize: 22,
    fontWeight: "800" as const,
    letterSpacing: -0.4,
  };
}

function sub(theme: ReturnType<typeof useTheme>) {
  return { color: theme.colors.muted, fontSize: 12, lineHeight: 18 };
}

function optionStyle(theme: ReturnType<typeof useTheme>, selected: boolean) {
  return {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
    borderWidth: 1,
    borderColor: selected ? theme.colors.accent : theme.colors.border,
  };
}

function optionText(theme: ReturnType<typeof useTheme>, selected: boolean) {
  return {
    color: selected ? theme.colors.accentText : theme.colors.text,
    fontSize: 14,
    fontWeight: "700" as const,
  };
}
