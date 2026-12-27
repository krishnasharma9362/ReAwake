import { Image, Linking, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Label } from "../components/ui";
import { LEGAL_ENTITY, LEGAL_LOCATION, SUPPORT_EMAIL } from "../config";
import { useTheme } from "../theme";
import { APP_VERSION } from "../lib/version";

const STORY: { title: string; body: string }[] = [
  {
    title: "The morning that started it",
    body: "ReWakey began with one simple problem: the alarm rang, and the hand found Snooze without waking the mind. Five minutes later the same thing. The morning was gone before it started.",
  },
  {
    title: "A small task beats a big button",
    body: "An alarm should not stop because a finger touched the screen. It should stop when the brain is on. So every ReWakey alarm ends with a short mission: a sum, a pattern, a shake, a walk, a shout. Small effort, real wake-up.",
  },
  {
    title: "Mornings are made the night before",
    body: "The timetable, the focus timer and the music are all part of the same idea. A calm plan at night makes an easy morning. ReWakey keeps the plan, the sound and the first task in one place.",
  },
  {
    title: "What we will not do",
    body: "No ads. No noisy streaks that shame you. No data leaving your phone in this build. ReWakey is a quiet tool that helps you get up and start.",
  },
];

export function AboutScreen({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useTheme();

  const review = () => {
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      "My ReWakey Alarm review",
    )}&body=${encodeURIComponent("What I think of ReWakey Alarm:\n\n")}`;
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
            <Text style={{ color: theme.colors.text, fontSize: 17, fontWeight: "800" }}>About ReWakey</Text>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
              Version {APP_VERSION}
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: theme.colors.muted, fontSize: 24, lineHeight: 26 }}>×</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}>
          <View style={{ alignItems: "center", gap: 8, paddingVertical: 6 }}>
            <Image
              source={require("../../assets/brand-mark.png")}
              accessibilityLabel="ReWakey logo"
              style={{ width: 76, height: 76, borderRadius: 20 }}
            />
            <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "900" }}>
              ReWakey Alarm
            </Text>
          </View>

          <Card style={{ gap: 6 }}>
            <Label>Our motive</Label>
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
              Wake up, not just switch off a sound.
            </Text>
          </Card>

          {STORY.map((part) => (
            <View key={part.title} style={{ gap: 4 }}>
              <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>
                {part.title}
              </Text>
              <Text style={{ color: theme.colors.textSoft, fontSize: 12.5, lineHeight: 19 }}>
                {part.body}
              </Text>
            </View>
          ))}

          <Card style={{ gap: 8, marginTop: 6 }}>
            <Label>Write a review</Label>
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              Tell us what wakes you up.
            </Text>
            <Button title="Write a review" onPress={review} />
          </Card>

          <Text style={{ color: theme.colors.muted, fontSize: 10, textAlign: "center", marginTop: 6 }}>
            ReWakey · {APP_VERSION} · {LEGAL_ENTITY}, {LEGAL_LOCATION}
          </Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
