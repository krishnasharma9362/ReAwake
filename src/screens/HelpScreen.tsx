import { useState } from "react";
import { Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Label } from "../components/ui";
import { useTheme } from "../theme";

export const SUPPORT_EMAIL = "support@reawake.app";

const FAQS: { q: string; a: string }[] = [
  {
    q: "My alarm did not ring. What do I check?",
    a: "Open Settings on the phone, then Apps → ReAwake Alarm → Battery and pick Unrestricted. Also allow notifications. The phone stops alarm apps that it thinks are asleep. Turn on the alarm again after you change this.",
  },
  {
    q: "The alarm rings as a phone alert when the app is closed. Why?",
    a: "Android only lets the alarm app ring on its own while it is open. When the app is closed, ReAwake Alarm sends a loud alert to the phone, and the alert repeats for about seven minutes. Tap it and the full alarm screen opens with your missions.",
  },
  {
    q: "The timer stopped when I closed the app.",
    a: "The countdown is saved, and a phone alert rings when the time is up, even with the app closed. When you open the app again, the timer shows the correct time left.",
  },
  {
    q: "A sensor mission does not see my steps, shouts or shakes.",
    a: "Allow the phone permission when it asks. For steps, allow Physical activity. For the shout mission, allow the microphone. Without the permission the mission shows a tap fallback, so you can still stop the alarm.",
  },
  {
    q: "Can I remove the app while an alarm rings?",
    a: "Yes. Android blocks an app from locking the uninstall screen without special rights, so ReAwake Alarm does not do that. Back is blocked inside the ring screen, and the alarm keeps ringing in the phone alerts.",
  },
  {
    q: "Where is my data kept?",
    a: "On this phone. Alarms, timetable, wake-up log and focus time never leave the phone in this build. Signing out keeps the alarms.",
  },
  {
    q: "How do I turn Pro on?",
    a: "Open Settings → See Pro. Pro opens all missions, focus methods, timer looks, themes and 20 music tracks. This build unlocks Pro in the app for testing.",
  },
];

export function HelpScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();
  const [open, setOpen] = useState<number | null>(0);

  const mail = (subject: string, body: string) => {
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    Linking.openURL(url).catch(() => undefined);
  };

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
            <Text style={{ color: theme.colors.text, fontSize: 17, fontWeight: "800" }}>Help & FAQ</Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }}>
              Answers first, then a real person.
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: theme.colors.muted, fontSize: 24, lineHeight: 26 }}>×</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 10 }}>
          <Card style={{ gap: 8 }}>
            <Label>Talk to us</Label>
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
              Write to {SUPPORT_EMAIL}. Tell us the phone model, the Android version and what
              happened. We read every message.
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button
                title="Email support"
                compact
                onPress={() =>
                  mail("ReAwake Alarm · I need help", "Phone model:\nAndroid version:\nWhat happened:\n\n")
                }
              />
              <Button
                title="Send feedback"
                variant="soft"
                compact
                onPress={() =>
                  mail("ReAwake Alarm · feedback", "What I like:\nWhat is hard to use:\nWhat I want next:\n\n")
                }
              />
            </View>
          </Card>

          <Label style={{ marginTop: 6 }}>Questions</Label>
          {FAQS.map((item, index) => {
            const active = open === index;
            return (
              <Pressable
                key={item.q}
                onPress={() => setOpen(active ? null : index)}
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.accent : theme.colors.border,
                  padding: 13,
                  gap: 6,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ flex: 1, color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
                    {item.q}
                  </Text>
                  <Text style={{ color: theme.colors.accent, fontSize: 12 }}>{active ? "▴" : "▾"}</Text>
                </View>
                {active ? (
                  <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
                    {item.a}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}

          <Text style={{ color: theme.colors.muted, fontSize: 10, textAlign: "center", marginTop: 10 }}>
            A person answers at {SUPPORT_EMAIL}.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
