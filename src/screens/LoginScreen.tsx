import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { LegalScreen, type LegalDocId } from "./LegalScreen";
import { authService, type AuthProvider } from "../services/auth";
import { useTheme } from "../theme";
import type { Account } from "../types";

/**
 * Sign-in is optional. The alarm never needs an account or a network.
 * Google and Apple use a local preview service until the owner wires Supabase.
 * Email and phone OTP are not implemented.
 */
export function LoginScreen({
  acceptedTerms,
  onAcceptTerms,
  onSignedIn,
  onGuest,
  onClose,
}: {
  acceptedTerms: boolean;
  onAcceptTerms: (value: boolean) => void;
  onSignedIn: (account: Account) => void;
  onGuest: () => void;
  onClose?: () => void;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState<AuthProvider | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [legal, setLegal] = useState<LegalDocId | null>(null);
  const service = authService();

  const signIn = async (provider: AuthProvider) => {
    if (!acceptedTerms) {
      setError("Accept the terms to sign in.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(provider);
    const result = await service.signInWith(provider);
    setBusy(null);
    if (result.status === "success" && result.account) {
      onSignedIn(result.account);
      return;
    }
    setNotice(result.message);
  };

  const social = (provider: AuthProvider, label: string, icon: string, color: string) => (
    <Pressable
      onPress={() => void signIn(provider)}
      disabled={busy !== null}
      accessibilityLabel={label}
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: 13,
        paddingHorizontal: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        opacity: busy && busy !== provider ? 0.55 : 1,
      }}
    >
      <Text style={{ fontSize: 17, width: 22, color, fontWeight: "900" }}>{icon}</Text>
      <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 13.5, flex: 1 }}>
        {label}
      </Text>
      {busy === provider ? <ActivityIndicator color={theme.colors.accent} /> : <Text style={{ color: theme.colors.muted }}>›</Text>}
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient
        colors={theme.colors.gradient}
        style={{ position: "absolute", left: 0, right: 0, top: 0, height: 310 }}
      />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom", "left", "right"]}>
        <ScrollView
          contentContainerStyle={{ padding: 22, paddingBottom: 36, gap: 12, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8 }}>
            <Text style={{ color: theme.colors.accent, fontSize: 10, letterSpacing: 2.6, fontWeight: "900", flex: 1 }}>
              REAWAKE
            </Text>
            {onClose ? (
              <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close sign-in">
                <Text style={{ color: theme.colors.textSoft, fontSize: 20 }}>×</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={{ gap: 6, marginTop: 4 }}>
            <Text style={{ color: theme.colors.text, fontSize: 32, fontWeight: "900", letterSpacing: -0.8 }}>
              Wake up your way.
            </Text>
            <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 19 }}>
              Alarms, missions and focus stay free without an account.
            </Text>
          </View>

          <View style={{ gap: 8, marginTop: 10 }}>
            {social("google", "Continue with Google", "G", "#4285F4")}
            {social("apple", "Continue with Apple", "", theme.colors.text)}
          </View>

          <View style={{ gap: 8, marginTop: 2 }}>
            <LockedRow icon="✉️" title="Continue with Email" />
            <LockedRow icon="📱" title="Continue with Phone" />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 9, marginVertical: 4 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border }} />
            <Text style={{ color: theme.colors.muted, fontSize: 10 }}>OR</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border }} />
          </View>

          <Button title="Continue as guest" variant="soft" onPress={onGuest} />

          {notice ? (
            <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>{notice}</Text>
          ) : null}
          {error ? <Text style={{ color: theme.colors.danger, fontSize: 11 }}>{error}</Text> : null}

          <Pressable
            onPress={() => onAcceptTerms(!acceptedTerms)}
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 9, marginTop: 4 }}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 6,
                borderWidth: 2,
                borderColor: acceptedTerms ? theme.colors.accent : theme.colors.border,
                backgroundColor: acceptedTerms ? theme.colors.accent : "transparent",
                alignItems: "center",
                justifyContent: "center",
                marginTop: 1,
              }}
            >
              {acceptedTerms ? (
                <Text style={{ color: theme.colors.accentText, fontSize: 12, fontWeight: "900" }}>✓</Text>
              ) : null}
            </View>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, lineHeight: 17, flex: 1 }}>
              I accept the{" "}
              <Text onPress={() => setLegal("terms")} style={legalLink(theme.colors.accent)}>
                Terms
              </Text>{" "}
              and{" "}
              <Text onPress={() => setLegal("privacy")} style={legalLink(theme.colors.accent)}>
                Privacy Policy
              </Text>
              .
            </Text>
          </Pressable>

          <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 15, marginTop: "auto" }}>
            Google and Apple are local previews in this build, not real accounts. No password, OTP
            or token is sent. Guest data stays on this phone.
          </Text>
        </ScrollView>
      </SafeAreaView>

      <LegalScreen visible={legal === "terms"} doc="terms" onClose={() => setLegal(null)} />
      <LegalScreen visible={legal === "privacy"} doc="privacy" onClose={() => setLegal(null)} />
    </View>
  );
}

function LockedRow({ icon, title }: { icon: string; title: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: 13,
        paddingHorizontal: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 11,
        opacity: 0.55,
      }}
    >
      <Text style={{ fontSize: 16, width: 22 }}>{icon}</Text>
      <Text style={{ color: theme.colors.text, fontWeight: "700", fontSize: 13.5, flex: 1 }}>{title}</Text>
      <Text
        style={{
          color: theme.colors.accent,
          backgroundColor: theme.colors.accentSoft,
          borderRadius: 999,
          paddingHorizontal: 7,
          paddingVertical: 2,
          fontSize: 9,
          fontWeight: "800",
        }}
      >
        COMING SOON
      </Text>
    </View>
  );
}

function legalLink(color: string) {
  return { color, fontWeight: "800" as const, textDecorationLine: "underline" as const };
}
