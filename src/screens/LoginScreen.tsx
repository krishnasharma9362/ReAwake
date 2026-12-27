import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { SUPPORT_EMAIL } from "../config";
import { note } from "../lib/feedback";
import { authService, type AuthProvider, createTestAccount } from "../services/auth";
import { useTheme } from "../theme";
import type { Account } from "../types";
import { LegalScreen, type LegalDocId } from "./LegalScreen";

/**
 * Sign-in is optional. Google is the only real provider.
 * Email and phone OTP are disabled with a clear badge. Guest mode always works.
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
  onSignedIn: (account: Account, referralCode?: string) => void;
  onGuest?: () => void;
  onClose?: () => void;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [referralCode, setReferralCode] = useState("");
  const [loginValue, setLoginValue] = useState("");
  const [legal, setLegal] = useState<LegalDocId | null>(null);
  const service = authService();

  const handleEmailOrNumber = () => {
    if (!acceptedTerms) {
      setError("Accept the terms to sign in.");
      return;
    }
    setError(null);
    setNotice(null);
    const value = loginValue.trim();
    if (value === "101" && (typeof __DEV__ !== "undefined" ? __DEV__ : false)) {
      const testAccount = createTestAccount();
      onSignedIn(testAccount, referralCode.trim() || undefined);
      return;
    }
    setNotice("Email/phone OTP is coming soon. Real sign-in is available with Google.");
  };

  const signIn = async (provider: AuthProvider) => {
    if (!acceptedTerms) {
      setError("Accept the terms to sign in.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    const result = await service.signInWith(provider);
    setBusy(false);
    if (result.status === "success" && result.account) {
      if (referralCode.trim()) {
        note("Referral code saved", "It is applied after your first alarm.");
      }
      onSignedIn(result.account, referralCode.trim() || undefined);
      return;
    }
    if (result.status === "cancelled") {
      setNotice(result.message);
      return;
    }
    setNotice(result.message);
  };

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
              REWAKEY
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
            <Pressable
              onPress={() => void signIn("google")}
              disabled={busy}
              accessibilityLabel="Continue with Google"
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
                opacity: busy ? 0.7 : 1,
              }}
            >
              <Text style={{ fontSize: 17, width: 22, color: "#4285F4", fontWeight: "900" }}>G</Text>
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 13.5, flex: 1 }}>
                Continue with Google
              </Text>
              {busy ? <ActivityIndicator color={theme.colors.accent} /> : <Text style={{ color: theme.colors.muted }}>›</Text>}
            </Pressable>
            {service.configured ? (
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
                Uses your Google account. No password is stored by ReWakey.
              </Text>
            ) : (
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
                Google sign-in is not configured in this build. Owner must fill app.json expo.extra.supabaseAnonKey. Your alarms still work without an account.
              </Text>
            )}
          </View>

          <View style={{ gap: 8, marginTop: 2 }}>
            <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 13.5 }}>
              Login with email or number
            </Text>
            <TextInput
              value={loginValue}
              onChangeText={setLoginValue}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="Email or phone number"
              placeholderTextColor={theme.colors.muted}
              accessibilityLabel="Login with email or number"
              style={{
                color: theme.colors.text,
                backgroundColor: theme.colors.surfaceAlt,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.colors.border,
                paddingHorizontal: 11,
                paddingVertical: 9,
                fontSize: 13,
              }}
            />
            <Button
              title={busy ? "Please wait…" : "Continue"}
              compact
              onPress={handleEmailOrNumber}
              disabled={busy}
            />
            <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
              Email/phone OTP is coming soon for real users. Test code 101 works in debug builds only.
            </Text>
          </View>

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
            Signed-in wake events go to the ReWakey leaderboard.
            Need help? {SUPPORT_EMAIL}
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
