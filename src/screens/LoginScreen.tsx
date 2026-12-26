import { LinearGradient } from "expo-linear-gradient";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TermsScreen } from "./TermsScreen";
import { useTheme } from "../theme";
import type { Account } from "../types";

/** The one test code that signs in at once, so testing needs no account. */
const TEST_CODE = "101";

type Mode = "none" | "email" | "phone";

export function LoginScreen({
  acceptedTerms,
  onAcceptTerms,
  onSignedIn,
}: {
  acceptedTerms: boolean;
  onAcceptTerms: (value: boolean) => void;
  onSignedIn: (account: Account) => void;
}) {
  const theme = useTheme();
  const [value, setValue] = useState("");
  const [mode, setMode] = useState<Mode>("none");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [termsOpen, setTermsOpen] = useState(false);

  const signIn = (account: Account) => {
    if (!acceptedTerms) {
      setError("Tick the terms box before you continue.");
      return;
    }
    setError(null);
    onSignedIn(account);
  };

  /**
   * The first character picks the field: a letter means email, a digit means
   * phone. Changing the keyboard can move the caret, so the caret is put back
   * at the end after every change.
   */
  const change = (text: string) => {
    setError(null);
    if (text.length === 0) {
      setMode("none");
      setValue("");
      return;
    }
    const first = text[0];
    const nextMode: Mode = /[0-9]/.test(first) ? "phone" : "email";
    if (nextMode !== mode) setMode(nextMode);
    const next =
      nextMode === "phone"
        ? text.replace(/[^0-9]/g, "").slice(0, 10)
        : text.replace(/\s/g, "").slice(0, 60);
    setValue(next);
    const caret = next.length;
    setTimeout(() => {
      const field = inputRef.current as unknown as {
        setSelectionRange?: (start: number, end: number) => void;
      } | null;
      field?.setSelectionRange?.(caret, caret);
    }, 0);
  };

  const submit = () => {
    const clean = value.trim();
    if (clean === TEST_CODE) {
      signIn({ name: "Test user", email: "test@reawake.app", method: "test", at: Date.now() });
      return;
    }
    if (mode === "phone") {
      if (clean.length < 10) {
        setError("Type your 10 digit phone number.");
        return;
      }
      signIn({
        name: `User ${clean.slice(-4)}`,
        email: `${clean}@phone.reawake.app`,
        method: "phone",
        phone: clean,
        at: Date.now(),
      });
      return;
    }
    if (mode === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
        setError("That email looks wrong. Check it and try again.");
        return;
      }
      signIn({
        name: clean.split("@")[0],
        email: clean,
        method: "email",
        at: Date.now(),
      });
      return;
    }
    setError("Type your email or phone number first.");
  };

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient
        colors={theme.colors.gradient}
        style={{ position: "absolute", left: 0, right: 0, top: 0, height: 330 }}
      />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom", "left", "right"]}>
        <ScrollView
          contentContainerStyle={{ padding: 22, paddingBottom: 40, gap: 16, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ marginTop: 12, gap: 6 }}>
            <Text style={{ color: theme.colors.accent, fontSize: 10, letterSpacing: 3, fontWeight: "800" }}>
              REAWAKE ALARM
            </Text>
            <Text style={{ color: theme.colors.text, fontSize: 34, fontWeight: "900", letterSpacing: -1 }}>
              Wake up your way.
            </Text>
            <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 19 }}>
              Missions, focus timers, calm music and 4 themes. Sign in to keep your setup in one place.
            </Text>
          </View>

          <Pressable
            onPress={() =>
              signIn({ name: "ReAwake User", email: "user@gmail.com", method: "google", at: Date.now() })
            }
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 14,
              paddingVertical: 14,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              marginTop: 6,
            }}
          >
            <Text style={{ fontSize: 16, fontWeight: "900", color: "#4285F4" }}>G</Text>
            <Text style={{ color: "#1F1F1F", fontWeight: "800", fontSize: 14 }}>
              Continue with Google
            </Text>
          </Pressable>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginVertical: 2 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border }} />
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>or</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.border }} />
          </View>

          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: theme.colors.border,
              padding: 14,
              gap: 10,
            }}
          >
            <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 14 }}>
              Login with email / phone number
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
              Start with a letter for email. Start with a number for phone. The keyboard changes to
              match what you type.
            </Text>
            <TextInput
              ref={inputRef}
              value={value}
              onChangeText={change}
              onSubmitEditing={submit}
              placeholder="you@school.com or 9876543210"
              placeholderTextColor={theme.colors.muted}
              keyboardType={mode === "phone" ? "number-pad" : "email-address"}
              autoCapitalize="none"
              autoCorrect={false}
              inputMode={mode === "phone" ? "numeric" : "email"}
              style={{
                backgroundColor: theme.colors.surfaceAlt,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: error ? theme.colors.danger : theme.colors.border,
                color: theme.colors.text,
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 15,
                fontWeight: "700",
              }}
            />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text
                style={{
                  color: mode === "phone" ? theme.colors.accent : theme.colors.muted,
                  fontSize: 10,
                  fontWeight: "800",
                  backgroundColor: mode === "phone" ? theme.colors.accentSoft : "transparent",
                  paddingHorizontal: mode === "phone" ? 8 : 0,
                  paddingVertical: mode === "phone" ? 3 : 0,
                  borderRadius: 999,
                }}
              >
                {mode === "phone" ? "PHONE MODE" : ""}
              </Text>
              <Text
                style={{
                  color: mode === "email" ? theme.colors.accent : theme.colors.muted,
                  fontSize: 10,
                  fontWeight: "800",
                  backgroundColor: mode === "email" ? theme.colors.accentSoft : "transparent",
                  paddingHorizontal: mode === "email" ? 8 : 0,
                  paddingVertical: mode === "email" ? 3 : 0,
                  borderRadius: 999,
                  flex: 1,
                }}
              >
                {mode === "email" ? "EMAIL MODE" : ""}
              </Text>
            </View>
            <Pressable
              onPress={submit}
              style={{
                borderRadius: 12,
                paddingVertical: 13,
                alignItems: "center",
                backgroundColor: theme.colors.accent,
              }}
            >
              <Text style={{ color: theme.colors.accentText, fontWeight: "900", fontSize: 14 }}>
                Continue
              </Text>
            </Pressable>
            <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
              Type {TEST_CODE} to sign in at once. This code is only for testing.
            </Text>
          </View>

          {error ? <Text style={{ color: theme.colors.danger, fontSize: 12 }}>{error}</Text> : null}

          <Pressable
            onPress={() => onAcceptTerms(!acceptedTerms)}
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 10, marginTop: 4 }}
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
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18, flex: 1 }}>
              I accept the{" "}
              <Text
                onPress={() => setTermsOpen(true)}
                style={{ color: theme.colors.accent, fontWeight: "800", textDecorationLine: "underline" }}
              >
                Terms & Conditions
              </Text>
              .
            </Text>
          </Pressable>

          <Text style={{ color: theme.colors.muted, fontSize: 10, marginTop: "auto", textAlign: "center" }}>
            Sign-in is a demo in this build. Nothing leaves your phone.
          </Text>
        </ScrollView>
      </SafeAreaView>

      <TermsScreen
        visible={termsOpen}
        onClose={() => setTermsOpen(false)}
        onAccept={() => onAcceptTerms(true)}
        accepted={acceptedTerms}
      />
    </View>
  );
}
