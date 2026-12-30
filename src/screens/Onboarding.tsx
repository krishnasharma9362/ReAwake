import { useState } from "react";
import { Image, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TimeWheel } from "../components/Wheel";
import { MISSIONS } from "../missions/catalog";
import { soundName } from "../lib/sounds";
import { repeatLabel } from "../lib/time";
import { useTheme } from "../theme";
import type { Alarm, MissionId } from "../types";

const REPEATS: { label: string; days: number[] }[] = [
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Once", days: [] },
];

const FIRST_MISSIONS: MissionId[] = ["math", "shake", "typing"];

/**
 * The first alarm takes two taps after the permissions. Time, then Set.
 * Everything else uses a good default and can be changed later in the editor.
 */
export function Onboarding({
  pro,
  onDone,
  onSkip,
  onEmailOptIn,
}: {
  pro: boolean;
  onDone: (alarm: Alarm) => void;
  onSkip: () => void;
  onUpgrade: () => void;
  onEmailOptIn?: (value: boolean) => void;
}) {
  const theme = useTheme();
  const [step, setStep] = useState(0);
  const [hour, setHour] = useState(7);
  const [minute, setMinute] = useState(0);
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [mission, setMission] = useState<MissionId>("math");
  const [label, setLabel] = useState("");
  const [emailOptIn, setEmailOptIn] = useState(false);

  const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  const finish = () => {
    onEmailOptIn?.(emailOptIn);
    onDone({
      id: `alarm-${Date.now().toString(36)}`,
      hour,
      minute,
      label: label.trim() || "Morning",
      days,
      enabled: true,
      sound: "dawn",
      missions: [mission],
      difficulty: 2,
      // Snooze is off on a fresh install. The user turns it on when wanted.
      snoozeMin: 0,
      snoozeLimit: 0,
      ramp: true,
      loud: false,
      // Wake-up Check needs Pro, so a new free alarm never starts with it.
      wakeCheck: pro,
      checkDelay: 3,
      wakeQuote: "q1",
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom", "left", "right"]}>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Image
              source={require("../../assets/brand-mark-black.png")}
              style={{ width: 28, height: 28, borderRadius: 8 }}
            />
            <Text style={{ flex: 1, color: theme.colors.text, fontSize: 15, fontWeight: "900" }}>
              Your first alarm
            </Text>
            <Pressable onPress={onSkip} hitSlop={10} accessibilityLabel="Skip">
              <Text style={{ color: theme.colors.muted, fontSize: 12 }}>Skip</Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {[0, 1].map((index) => (
              <View
                key={index}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 999,
                  backgroundColor: index <= step ? theme.colors.accent : theme.colors.surfaceAlt,
                }}
              />
            ))}
          </View>
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
            Step {step + 1} of 2 · {step === 0 ? "Time" : "Ready"}
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {step === 0 ? (
            <View style={{ gap: 14 }}>
              <Text style={{ color: theme.colors.muted, fontSize: 12.5, lineHeight: 18 }}>
                Pick a time. Weekdays is already on.
              </Text>
              <View style={{ alignItems: "center" }}>
                <TimeWheel
                  hour={hour}
                  minute={minute}
                  onChange={(h, m) => {
                    setHour(h);
                    setMinute(m);
                  }}
                />
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {REPEATS.map((item) => {
                  const selected = item.days.join() === days.join();
                  return (
                    <Pressable
                      key={item.label}
                      onPress={() => setDays(item.days)}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? theme.colors.accent : theme.colors.textSoft,
                          fontSize: 11.5,
                          fontWeight: "800",
                        }}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              <View
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  padding: 16,
                  gap: 4,
                }}
              >
                <Text style={{ color: theme.colors.muted, fontSize: 11, letterSpacing: 1.4, fontWeight: "800" }}>
                  YOUR ALARM
                </Text>
                <Text style={{ color: theme.colors.text, fontSize: 46, fontWeight: "900", letterSpacing: -1.5 }}>
                  {time}
                </Text>
                <Text style={{ color: theme.colors.textSoft, fontSize: 12.5 }}>
                  {repeatLabel(days)} · {soundName("dawn")}
                </Text>
              </View>

              <Text style={{ color: theme.colors.muted, fontSize: 12.5, lineHeight: 18 }}>
                Pick the task that stops it.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {FIRST_MISSIONS.map((id) => {
                  const info = MISSIONS.find((item) => item.id === id);
                  const selected = mission === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setMission(id)}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? theme.colors.accentText : theme.colors.text,
                          fontSize: 11.5,
                          fontWeight: "800",
                        }}
                      >
                        {info?.name ?? id}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={label}
                onChangeText={setLabel}
                placeholder="Label (optional)"
                placeholderTextColor={theme.colors.muted}
                maxLength={30}
                accessibilityLabel="Alarm label"
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  color: theme.colors.text,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  fontSize: 14,
                }}
              />
              <Pressable
                onPress={() => setEmailOptIn((value) => !value)}
                style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6 }}
              >
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 6,
                    borderWidth: 1,
                    borderColor: emailOptIn ? theme.colors.accent : theme.colors.border,
                    backgroundColor: emailOptIn ? theme.colors.accent : "transparent",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {emailOptIn ? <Text style={{ color: theme.colors.accentText, fontSize: 12, fontWeight: "900" }}>✓</Text> : null}
                </View>
                <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, flex: 1 }}>
                  Get Pro discounts and new mission alerts by email.
                </Text>
              </Pressable>

              <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
                The alarm rings at full volume, even on the lock screen.
              </Text>
            </View>
          )}
        </ScrollView>

        <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingBottom: 6, paddingTop: 6 }}>
          {step > 0 ? (
            <Pressable
              onPress={() => setStep(0)}
              style={{
                paddingVertical: 14,
                paddingHorizontal: 20,
                borderRadius: 16,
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
            onPress={() => (step === 0 ? setStep(1) : finish())}
            testID={step === 0 ? "first-alarm-next" : "first-alarm-set"}
            style={{
              flex: 1,
              paddingVertical: 15,
              borderRadius: 16,
              backgroundColor: theme.colors.accent,
              alignItems: "center",
            }}
          >
            <Text style={{ color: theme.colors.accentText, fontSize: 14.5, fontWeight: "900" }}>
              {step === 0 ? "Next" : "Set alarm"}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
