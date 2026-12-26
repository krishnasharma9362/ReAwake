import { useEffect, useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
import { Button, Divider, Label } from "./ui";
import { note } from "../lib/feedback";
import { copyText } from "../lib/alarmEngine";
import { REFERRAL_REWARD_DAYS, referralService, referralShareText, type ReferralSummary } from "../services/referral";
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
    referralService()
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
    if (!summary) return;
    const copiedOk = await copyText(summary.code);
    setCopied(copiedOk);
    note(copiedOk ? "Code copied" : "Could not copy", copiedOk ? "Share it with a friend." : "Long-press the code to copy it.");
    setTimeout(() => setCopied(false), 1600);
  };

  const share = async () => {
    if (!summary) return;
    try {
      await Share.share({ message: referralShareText(summary.code) });
    } catch {
      // The sheet can be dismissed without an error worth showing.
    }
  };

  return (
    <View style={{ gap: compact ? 7 : 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ fontSize: 16 }}>🎁</Text>
        <Label>Invite a friend</Label>
        <View style={{ flex: 1 }} />
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>+{REFERRAL_REWARD_DAYS} days Pro</Text>
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
        Earn 1 week of Pro when a friend installs, enters your code and finishes their first alarm.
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
          {summary?.code ?? "…"}
        </Text>
        <Pressable onPress={copy} hitSlop={8} accessibilityLabel="Copy referral code">
          <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
            {copied ? "Copied" : "Copy"}
          </Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button title="Share invite" compact onPress={share} />
        <Button title="How it works" compact variant="ghost" onPress={share} />
      </View>

      <Divider />
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
          {summary?.joined ?? 0} friends joined
        </Text>
        <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
          {summary?.earnedWeeks ?? 0} weeks earned
        </Text>
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
        Pending: {summary?.pending ?? 0} · rewards need the referral server.
      </Text>
    </View>
  );
}
