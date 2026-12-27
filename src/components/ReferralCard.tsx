import { useEffect, useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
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

  useEffect(() => {
    let live = true;
    referralService(account)
      .getSummary(account)
      .then((value) => {
        if (live) setSummary(value);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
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

  return (
    <View style={{ gap: compact ? 7 : 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ fontSize: 16 }}>🎁</Text>
        <Label>Invite a friend</Label>
        <View style={{ flex: 1 }} />
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>to 7 days Pro</Text>
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
        Each friend adds {REFERRAL_REWARD_DAYS} days of Pro after their first alarm.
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
