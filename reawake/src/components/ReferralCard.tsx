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

/**
 * Shows the real server code and counts when signed in. In guest mode it shows
 * a local code with an honest "sign in" note and never claims a reward.
 */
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

  const copy = async () => {
    if (!summary?.code) return;
    const copiedOk = await copyText(summary.code);
    setCopied(copiedOk);
    note(
      copiedOk ? "Code copied" : "Could not copy",
      copiedOk ? "Share it with a friend." : "Long-press the code to copy it.",
    );
    setTimeout(() => setCopied(false), 1600);
  };

  const share = async () => {
    if (!summary?.code) return;
    try {
      await Share.share({ message: referralShareText(summary.code) });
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
        Each friend who joins and finishes their first alarm tops up your Pro to{" "}
        {REFERRAL_REWARD_DAYS} days from then. It does not add {REFERRAL_REWARD_DAYS} extra days.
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
          {summary?.code || "Sign in to see your code"}
        </Text>
        <Pressable onPress={copy} hitSlop={8} accessibilityLabel="Copy referral code">
          <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
            {copied ? "Copied" : "Copy"}
          </Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button title="Share invite" compact onPress={share} disabled={!summary?.code} />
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
        {summary?.source === "local"
          ? " · Sign in for real referral status."
          : " · The server grants the reward after the first alarm."}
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
