import { useEffect, useState } from "react";
import { Pressable, Share, Text, TextInput, View } from "react-native";
import { Button } from "./ui";
import { note } from "../lib/feedback";
import { copyText } from "../lib/alarmEngine";
import {
  REFERRAL_REWARD_DAYS,
  referralService,
  referralShareText,
  type ReferralSummary,
} from "../services/referral";
import { useTheme } from "../theme";
import type { Account } from "../types";

type Tab = "share" | "code";

/**
 * Compact Refer & Earn. One short card with two tabs: Share and Enter code.
 * The same actions stay, with much less space. A user who types their own code
 * sees the real message at once, without a network call.
 */
export function ReferralCard({
  account,
  compact = false,
}: {
  account: Account | null;
  compact?: boolean;
}) {
  const theme = useTheme();
  const [tab, setTab] = useState<Tab>("share");
  const [summary, setSummary] = useState<ReferralSummary | null>(null);
  const [copied, setCopied] = useState(false);
  const [friendCode, setFriendCode] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyMessage, setApplyMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const loadSummary = (live: () => boolean) => {
    referralService(account)
      .getSummary(account)
      .then((value) => {
        if (live()) setSummary(value);
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    let live = true;
    loadSummary(() => live);
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  const test = account?.method === "test" || account?.preview === true;
  // A signed-in test account has no server code. It still shows a real code
  // shape, so the card never asks a signed-in user to sign in again.
  const displayCode = summary?.code
    ? summary.code
    : test && account
      ? `TEST-${(account.id ?? account.name ?? "LOCAL").slice(0, 4).toUpperCase()}`
      : account
        ? "No code yet"
        : "Sign in to see your code";

  // Test accounts have no server code. The test service makes TEST + seed,
  // so add that shape too. Codes compare without dashes or spaces.
  const testSeed =
    (account?.id ?? account?.name ?? "LOCAL").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6) || "LOCAL";
  const ownCodes = [summary?.code, account?.referralCode, displayCode, test ? `TEST${testSeed}` : ""]
    .filter((item): item is string => typeof item === "string" && item.length > 0)
    .map((item) => item.replace(/[^A-Z0-9]/g, "").toUpperCase());

  const copy = async () => {
    if (!displayCode) return;
    const copiedOk = await copyText(displayCode);
    setCopied(copiedOk);
    note(
      copiedOk ? "Code copied" : "Could not copy",
      copiedOk ? "Share it with a friend." : "Long-press the code to copy it.",
    );
    setTimeout(() => setCopied(false), 1600);
  };

  const share = async () => {
    if (!displayCode) return;
    try {
      await Share.share({ message: referralShareText(displayCode) });
    } catch {
      // The share sheet can be dismissed without an error worth showing.
    }
  };

  const applyCode = async () => {
    const code = friendCode.trim().toUpperCase();
    if (!code) {
      setApplyMessage({ ok: false, text: "Type your friend's code first." });
      return;
    }
    if (ownCodes.includes(code.replace(/[^A-Z0-9]/g, ""))) {
      setApplyMessage({ ok: false, text: "You cannot use your own code." });
      note("Code not applied", "You cannot use your own code.");
      return;
    }
    setApplying(true);
    setApplyMessage(null);
    let result: { ok: boolean; message: string };
    try {
      result = await referralService(account).recordReferral(code);
    } catch {
      result = { ok: false, message: "Could not reach the referral service. Try again later." };
    }
    setApplying(false);
    setApplyMessage({ ok: result.ok, text: result.message });
    note(result.ok ? "Code applied" : "Code not applied", result.message);
    if (result.ok) {
      setFriendCode("");
      loadSummary(() => true);
    }
  };

  return (
    <View style={{ gap: compact ? 8 : 10 }}>
      {/* Header and the two tabs on one compact row. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ fontSize: 15 }}>🎁</Text>
        <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800", flex: 1 }}>
          Refer & Earn
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
          {REFERRAL_REWARD_DAYS} days Pro each
        </Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          backgroundColor: theme.colors.surfaceAlt,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: theme.colors.border,
          padding: 3,
          gap: 3,
        }}
      >
        {(
          [
            { id: "share", label: "Share", testID: "referral-tab-share" },
            { id: "code", label: "Enter code", testID: "referral-tab-code" },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              testID={item.testID}
              onPress={() => setTab(item.id)}
              style={{
                flex: 1,
                paddingVertical: 8,
                borderRadius: 9,
                alignItems: "center",
                backgroundColor: active ? theme.colors.accent : "transparent",
              }}
            >
              <Text
                style={{
                  color: active ? theme.colors.accentText : theme.colors.textSoft,
                  fontSize: 12,
                  fontWeight: "800",
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {tab === "share" ? (
        <View style={{ gap: 8 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: theme.colors.surfaceAlt,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.colors.border,
              paddingHorizontal: 11,
              paddingVertical: 9,
            }}
          >
            <Text
              selectable
              testID="referral-own-code"
              style={{ flex: 1, color: theme.colors.text, fontSize: 14, fontWeight: "900", letterSpacing: 1.2 }}
            >
              {displayCode}
            </Text>
            <Pressable onPress={copy} hitSlop={8} accessibilityLabel="Copy referral code">
              <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
                {copied ? "Copied" : "Copy"}
              </Text>
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button title="Share invite" compact onPress={share} disabled={!displayCode} style={{ flex: 1 }} />
          </View>
          <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
            Your friend enters this code after sign-in. You both get {REFERRAL_REWARD_DAYS} days of Pro after their first alarm.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
            Type the code your friend sent. It is saved now and pays after your first alarm.
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TextInput
              value={friendCode}
              onChangeText={setFriendCode}
              placeholder="Friend's code"
              placeholderTextColor={theme.colors.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={20}
              testID="referral-code-input"
              style={{
                flex: 1,
                backgroundColor: theme.colors.surfaceAlt,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: theme.colors.border,
                color: theme.colors.text,
                paddingHorizontal: 11,
                paddingVertical: 9,
                fontSize: 13,
                fontWeight: "700",
              }}
            />
            <Button
              title={applying ? "Applying…" : "Apply"}
              compact
              disabled={applying || !friendCode.trim()}
              onPress={applyCode}
            />
          </View>
          {applyMessage ? (
            <Text
              testID="referral-apply-message"
              style={{ color: applyMessage.ok ? theme.colors.success : theme.colors.danger, fontSize: 11, lineHeight: 15 }}
            >
              {applyMessage.text}
            </Text>
          ) : null}
        </View>
      )}

      {/* One compact status line for both tabs. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ color: theme.colors.textSoft, fontSize: 10.5, flex: 1 }} numberOfLines={1}>
          {summary?.joined ?? 0} joined · {summary?.pending ?? 0} pending · {summary?.qualified ?? 0} earned
        </Text>
        {test ? <Text style={{ color: theme.colors.muted, fontSize: 9.5 }}>TEST code</Text> : null}
      </View>
      {summary?.referredStatus && summary.referredStatus !== "none" ? (
        <Text style={{ color: theme.colors.textSoft, fontSize: 10 }} numberOfLines={1}>
          You were referred: {summary.referredStatus}
          {summary.referredRewardExpiresAt ? ` · Pro until ${new Date(summary.referredRewardExpiresAt).toLocaleDateString()}` : ""}
        </Text>
      ) : null}
    </View>
  );
}
