import { LinearGradient } from "expo-linear-gradient";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { SUPPORT_EMAIL } from "../config";
import { supabase } from "../lib/supabase";
import { APP_VERSION } from "../lib/version";
import { note } from "../lib/feedback";
import { authService, type AuthProvider } from "../services/auth";
import { TEST_FEATURES } from "../lib/testChannels";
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
  onGuest: () => void;
  onClose?: () => void;
}) {
  const theme = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [referralCode, setReferralCode] = useState("");
  const [testCode, setTestCode] = useState("");
  const [legal, setLegal] = useState<LegalDocId | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportEmail, setSupportEmail] = useState("");
  const [supportSubject, setSupportSubject] = useState("");
  const [supportMessage, setSupportMessage] = useState("");
  const [supportNotice, setSupportNotice] = useState<string | null>(null);
  const service = authService();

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

  /**
   * Test code 101: owner-only local test sign-in.
   * Gate: TEST_FEATURES is true only when __DEV__ is true or app.json
   * expo.extra.buildChannel is "test". In a production build
   * (buildChannel "production") this code path is never shown or used.
   */
  const signInTest = () => {
    if (!TEST_FEATURES) return;
    if (testCode.trim() !== "101") {
      setError("Test code is not valid in this build.");
      return;
    }
    if (!acceptedTerms) {
      setError("Accept the terms to sign in.");
      return;
    }
    setError(null);
    const account: Account = {
      id: undefined,
      name: "TEST account",
      email: "",
      method: "test",
      preview: true,
      at: Date.now(),
    };
    onSignedIn(account);
  };

  const submitSupport = async () => {
    if (!supportEmail.trim() || !supportSubject.trim() || !supportMessage.trim()) {
      setSupportNotice("Fill in email, subject and message.");
      return;
    }
    try {
      if (supabase) {
        const { error } = await supabase.functions.invoke("support-ticket", {
          body: {
            contactEmail: supportEmail.trim(),
            subject: supportSubject.trim(),
            message: supportMessage.trim(),
            appVersion: APP_VERSION,
          },
        });
        if (error) {
          setSupportNotice("Could not send the request. Try again later or email " + SUPPORT_EMAIL + ".");
          return;
        }
      } else {
        const AsyncStorage = (await import("@react-native-async-storage/async-storage")).default;
        const key = "rewakey.support.prelogin";
        const raw = await AsyncStorage.getItem(key);
        const list = raw ? (JSON.parse(raw) as unknown[]) : [];
        list.push({
          contactEmail: supportEmail.trim(),
          subject: supportSubject.trim(),
          message: supportMessage.trim(),
          appVersion: APP_VERSION,
          at: Date.now(),
        });
        await AsyncStorage.setItem(key, JSON.stringify(list));
      }
      setSupportNotice("Request sent. We reply within 72 hours.");
      setSupportSubject("");
      setSupportMessage("");
    } catch {
      setSupportNotice("Could not send the request. Try again later or email " + SUPPORT_EMAIL + ".");
    }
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

          <Image
            source={require("../../assets/logo.png")}
            style={{ width: 72, height: 72, borderRadius: 18, marginTop: 6 }}
            accessibilityLabel="ReWakey logo"
          />
          <View style={{ gap: 6, marginTop: 4 }}>
            <Text style={{ color: theme.colors.text, fontSize: 32, fontWeight: "900", letterSpacing: -0.8 }}>
              Wake up your way.
            </Text>
            <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 19 }}>
              An account is required to use ReWakey. Alarms still ring offline after sign-in.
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
                Google sign-in is not configured in this build. Guest mode is fully open.
              </Text>
            )}
          </View>

          <View style={{ gap: 8, marginTop: 2 }}>
            <LockedRow icon="✉️" title="Continue with Email" />
            <LockedRow icon="📱" title="Continue with Phone" />
          </View>

          {TEST_FEATURES ? (
            <View style={{ gap: 6, marginTop: 4 }}>
              <Text style={{ color: theme.colors.textSoft, fontSize: 11, fontWeight: "700" }}>
                Test access (owner only)
              </Text>
              <TextInput
                value={testCode}
                onChangeText={setTestCode}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={6}
                placeholder="Enter test code"
                placeholderTextColor={theme.colors.muted}
                accessibilityLabel="Test access code"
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
              <Button title="Sign in with test code" variant="soft" onPress={signInTest} />
              <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                TEST account: no server session, no leaderboard, referral, promo or Pro writes.
              </Text>
            </View>
          ) : null}

          <View style={{ gap: 5, marginTop: 4 }}>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11, fontWeight: "700" }}>
              Referral code (optional)
            </Text>
            <TextInput
              value={referralCode}
              onChangeText={setReferralCode}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
              placeholder="Enter a friend's code"
              placeholderTextColor={theme.colors.muted}
              accessibilityLabel="Referral code"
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
            <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
              Applied after your first alarm. One code per account.
            </Text>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 9, marginVertical: 4 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border }} />
            <Text style={{ color: theme.colors.muted, fontSize: 10 }}>OR</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border }} />
          </View>

          <View style={{ gap: 6, marginTop: 4 }}>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11, fontWeight: "700" }}>
              Before you sign in
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <Text onPress={() => setLegal("terms")} style={legalLink(theme.colors.accent)}>
                Terms
              </Text>
              <Text onPress={() => setLegal("privacy")} style={legalLink(theme.colors.accent)}>
                Privacy
              </Text>
              <Text onPress={() => setLegal("refunds")} style={legalLink(theme.colors.accent)}>
                Refund
              </Text>
              <Text onPress={() => setSupportOpen(true)} style={legalLink(theme.colors.accent)}>
                Support
              </Text>
            </View>
            <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14 }}>
              We reply within 72 hours.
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
            Guest data stays on this phone. Signed-in wake events go to the ReWakey leaderboard.
            Need help? {SUPPORT_EMAIL}
          </Text>
        </ScrollView>
      </SafeAreaView>

      <LegalScreen visible={legal === "terms"} doc="terms" onClose={() => setLegal(null)} />
      <LegalScreen visible={legal === "privacy"} doc="privacy" onClose={() => setLegal(null)} />
      <LegalScreen visible={legal === "refunds"} doc="refunds" onClose={() => setLegal(null)} />

      <Modal visible={supportOpen} animationType="slide" onRequestClose={() => setSupportOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bg }}>
          <ScrollView contentContainerStyle={{ padding: 22, gap: 12 }}>
            <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900" }}>Support</Text>
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
              Login or terms question? Send a message. We reply within 72 hours.
            </Text>
            <TextInput
              value={supportEmail}
              onChangeText={setSupportEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Contact email"
              placeholderTextColor={theme.colors.muted}
              style={inputStyle(theme)}
            />
            <TextInput
              value={supportSubject}
              onChangeText={setSupportSubject}
              placeholder="Subject"
              placeholderTextColor={theme.colors.muted}
              style={inputStyle(theme)}
            />
            <TextInput
              value={supportMessage}
              onChangeText={setSupportMessage}
              placeholder="Message"
              placeholderTextColor={theme.colors.muted}
              multiline
              style={[inputStyle(theme), { minHeight: 100, textAlignVertical: "top" }]}
            />
            <Button title="Send request" onPress={() => void submitSupport()} />
            {supportNotice ? (
              <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>{supportNotice}</Text>
            ) : null}
            <Button title="Close" variant="soft" onPress={() => setSupportOpen(false)} />
          </ScrollView>
        </SafeAreaView>
      </Modal>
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

function inputStyle(theme: ReturnType<typeof useTheme>) {
  return {
    color: theme.colors.text,
    backgroundColor: theme.colors.surfaceAlt,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  };
}

function legalLink(color: string) {
  return { color, fontWeight: "800" as const, textDecorationLine: "underline" as const };
}
