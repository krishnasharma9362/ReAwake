import { useEffect, useState } from "react";
import { Pressable, Share, Text, TextInput, View } from "react-native";
import { Button, Divider, Label } from "./ui";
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

export function ReferralCard({
  account,
  compact = false,
}: {
  account: Account | null;
  compact?: boolean;
}) {
  const theme = useTheme();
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
    setApplying(true);
    setApplyMessage(null);
    const result = await referralService(account)
      .recordReferral(code)
      .catch(() => ({ ok: false, message: "Could not reach the referral service. Try again later." }));
    setApplying(false);
    setApplyMessage({ ok: result.ok, text: result.message });
    note(result.ok ? "Code applied" : "Code not applied", result.message);
    if (result.ok) {
      setFriendCode("");
      loadSummary(() => true);
    }
  };

  return (
    <View style={{ gap: compact ? 7 : 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ fontSize: 16 }}>🎁</Text>
        <Label>Refer & Earn</Label>
        <View style={{ flex: 1 }} />
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>1 week Pro each</Text>
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
        You both get {REFERRAL_REWARD_DAYS} days of Pro after your friend's first alarm.
      </Text>

      <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>Your code</Text>
      <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
        Share this code. Your friend enters it after they sign in.
      </Text>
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
        <Button title="Share invite" compact onPress={share} disabled={!displayCode} />
      </View>

      <Divider />

      <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
        Enter friend's code
      </Text>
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
          style={{ color: applyMessage.ok ? theme.colors.success : theme.colors.danger, fontSize: 10.5, lineHeight: 15 }}
        >
          {applyMessage.text}
        </Text>
      ) : null}

      <Divider />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
          {summary?.joined ?? 0} friends joined
        </Text>
        <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
          {summary?.qualified ?? 0} rewards earned
        </Text>
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
        Pending: {summary?.pending ?? 0}
        {test
          ? " · TEST code, this phone only."
          : summary?.source === "local"
            ? " · Sign in for real status."
            : " · Reward lands after the first alarm."}
      </Text>
      {summary?.referredStatus && summary.referredStatus !== "none" ? (
        <Text style={{ color: theme.colors.textSoft, fontSize: 10 }}>
          You were referred: {summary.referredStatus}
          {summary.referredRewardExpiresAt ? ` · Pro until ${new Date(summary.referredRewardExpiresAt).toLocaleDateString()}` : ""}
        </Text>
      ) : null}
    </View>
  );
}
