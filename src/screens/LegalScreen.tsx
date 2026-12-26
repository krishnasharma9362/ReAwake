import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { LEGAL_DOCS, type LegalDoc } from "../legal/content";
import { useTheme } from "../theme";

export type LegalDocId = "terms" | "privacy" | "refunds";

export function LegalScreen({
  visible,
  doc,
  onClose,
  onAccept,
  accepted,
}: {
  visible: boolean;
  doc: LegalDocId;
  onClose: () => void;
  onAccept?: () => void;
  accepted?: boolean;
}) {
  const theme = useTheme();
  const content: LegalDoc = LEGAL_DOCS[doc];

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
          <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "800", flex: 1 }}>
            {content.title}
          </Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close legal page">
            <Text style={{ color: theme.colors.muted, fontSize: 24, lineHeight: 26 }}>×</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 14 }}>
          <View
            style={{
              backgroundColor: theme.colors.accentSoft,
              borderRadius: 12,
              paddingHorizontal: 11,
              paddingVertical: 8,
            }}
          >
            <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800" }}>
              DRAFT · v{content.version} · updated {content.updated}
            </Text>
          </View>
          {content.sections.map((section) => (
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
            <Button
              title={accepted ? "Accepted" : "I accept"}
              onPress={() => {
                onAccept();
                onClose();
              }}
            />
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

/** Kept as a small wrapper so existing callers keep working. */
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
  return (
    <LegalScreen
      visible={visible}
      doc="terms"
      onClose={onClose}
      onAccept={onAccept}
      accepted={accepted}
    />
  );
}
