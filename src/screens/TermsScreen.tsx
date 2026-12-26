import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";

/**
 * Terms and conditions. Draft text for this build only. Replace it with the
 * version from a lawyer before the app goes to a store.
 */
export const TERMS: { title: string; body: string }[] = [
  {
    title: "1. About this app",
    body:
      "ReWakey Alarm is an alarm and focus timer app. It runs on your phone and stores your alarms, timetable and settings on that phone. These terms are a plain draft. They are not legal advice.",
  },
  {
    title: "2. Your account",
    body:
      "You sign in to keep your setup in one place. Keep your sign-in safe. One account is for one person. Tell us if someone else uses your account.",
  },
  {
    title: "3. Alarms are a tool, not a promise",
    body:
      "An alarm can fail. The phone can be off, in silent mode, out of battery, or the system can block a reminder. Do not use ReWakey Alarm as the only alarm for something you cannot miss, such as a flight or medicine.",
  },
  {
    title: "4. Pro plans",
    body:
      "Some missions, focus methods, timer looks, themes and music need Pro. The price and the billing period are shown before you pay. A store purchase follows the store rules for refunds and cancellation.",
  },
  {
    title: "5. Your content",
    body:
      "You own the labels, class names and sounds you add. You give us no rights to them. They stay on your phone. Do not add content that is illegal or that belongs to someone else.",
  },
  {
    title: "6. Acceptable use",
    body:
      "Do not copy, resell or reverse engineer the app. Do not use it to disturb other people on purpose. Do not try to break it or to reach data that is not yours.",
  },
  {
    title: "7. Music and sounds",
    body:
      "The bundled sounds and music are made for ReWakey Alarm and may only be used inside the app. A sound you add from your phone stays your responsibility.",
  },
  {
    title: "8. Privacy",
    body:
      "The app keeps your alarms, timetable, wake-up log and account details on your phone. It sends no data to a server in this build. If you later turn on cloud sync, this section will say what is sent.",
  },
  {
    title: "9. Changes",
    body:
      "We can change these terms. A new version shows in the app, and you must accept it before you use the app again.",
  },
  {
    title: "10. Contact",
    body: "Questions about these terms: support.codeado@gmail.com",
  },
];

export function TermsScreen({
  visible,
  onClose,
  onAccept,
  accepted,
}: {
  visible: boolean;
  onClose: () => void;
  onAccept?: () => void;
  accepted?: boolean;
}) {
  const theme = useTheme();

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
          <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "800" }}>
            Terms & Conditions
          </Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: theme.colors.muted, fontSize: 24, lineHeight: 26 }}>×</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 14 }}>
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
            Version 1.0 · December 2026 · draft
          </Text>
          {TERMS.map((section) => (
            <View key={section.title} style={{ gap: 5 }}>
              <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>
                {section.title}
              </Text>
              <Text style={{ color: theme.colors.textSoft, fontSize: 12.5, lineHeight: 19 }}>
                {section.body}
              </Text>
            </View>
          ))}
        </ScrollView>

        {onAccept ? (
          <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: theme.colors.border }}>
            <Pressable
              onPress={() => {
                onAccept();
                onClose();
              }}
              style={{
                backgroundColor: theme.colors.accent,
                borderRadius: 14,
                paddingVertical: 13,
                alignItems: "center",
              }}
            >
              <Text style={{ color: theme.colors.accentText, fontWeight: "800", fontSize: 14 }}>
                {accepted ? "Terms accepted" : "I accept the terms"}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}
