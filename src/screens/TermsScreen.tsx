import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { useTheme } from "../theme";

const TERMS = [
  { title: "1. Service", body: "ReWakey Alarm is an alarm clock app." },
  { title: "2. Use", body: "Use at your own risk. Keep your phone charged." },
  { title: "3. Privacy", body: "Data stays on your phone." },
  { title: "4. Changes", body: "Terms may change. New version shows in app." },
  { title: "5. Contact", body: "support.codeado@gmail.com" },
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
