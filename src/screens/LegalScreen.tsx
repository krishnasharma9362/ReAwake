import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";

export function LegalScreen({
  visible,
  onClose,
  kind,
}: {
  visible: boolean;
  onClose: () => void;
  kind: "terms" | "privacy" | "refunds";
}) {
  const theme = useTheme();
  const title =
    kind === "terms" ? "Terms & Conditions" : kind === "privacy" ? "Privacy Policy" : "Refunds & Cancellation";
  const body =
    kind === "terms"
      ? "ReWakey Alarm. Free app. Use at your own risk. Keep your phone charged."
      : kind === "privacy"
        ? "Data stays on your phone. No tracking."
        : "No payments in this build. Refunds follow store policy.";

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
          <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "800" }}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: theme.colors.muted, fontSize: 24, lineHeight: 26 }}>×</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
          <Text style={{ color: theme.colors.textSoft, fontSize: 12.5, lineHeight: 19 }}>{body}</Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
