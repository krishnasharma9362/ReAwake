import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Button, Card, Divider, Label, ScreenHeader } from "../components/ui";
import { ReferralCard } from "../components/ReferralCard";
import { note } from "../lib/feedback";
import { PRO_THEMES, isPro } from "../lib/premium";
import { entitlementOf } from "../lib/entitlements";
import {
  LEGACY_LIFETIME_NOTE,
  PRO_PLANS,
  billingProvider,
  type BillingPlanId,
  type PurchaseOutcome,
} from "../lib/billing";
import { promoService } from "../services/promo";
import { claimRewardedProDay } from "../services/rewardedPro";
import { useTheme } from "../theme";
import type { Account, Entitlement, Settings } from "../types";
import { LegalScreen, type LegalDocId } from "./LegalScreen";

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string; line: string }[] = [
  { icon: "alarm-outline", title: "Wake-up Check", line: "A second check after you dismiss." },
  { icon: "layers-outline", title: "Five missions", line: "Stack tasks on one alarm." },
  { icon: "musical-notes-outline", title: "Every sound", line: "All alarm sounds, offline." },
  { icon: "color-palette-outline", title: "Three themes", line: "Light, dark and mixed looks." },
  { icon: "image-outline", title: "White app logo", line: "Switch the launcher icon." },
  { icon: "stats-chart-outline", title: "Every focus method", line: "All timers and all timer looks." },
];

/** The subscription tab. It never claims a payment that cannot happen yet. */
export function ProScreen({
  settings,
  account,
  onEntitlement,
}: {
  settings: Settings;
  account: Account | null;
  onEntitlement: (entitlement: Entitlement) => void;
}) {
  const theme = useTheme();
  const pro = isPro(settings);
  const entitlement = entitlementOf(settings);
  const [planId, setPlanId] = useState<BillingPlanId>("annual");
  const [outcome, setOutcome] = useState<PurchaseOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeMessage, setCodeMessage] = useState<string | null>(null);
  const [codeOk, setCodeOk] = useState(false);
  const [legal, setLegal] = useState<LegalDocId | null>(null);
  const provider = billingProvider();
  const promo = promoService();

  const restore = async () => {
    setBusy(true);
    const result = await provider.restore();
    setOutcome(result);
    setBusy(false);
    if (result.status === "verified") {
      onEntitlement({ source: "purchase", label: "Google Play purchase", planId, at: Date.now() });
    }
  };

  const redeem = async () => {
    if (!promo.available) {
      setCodeOk(false);
      setCodeMessage("Promo codes are not connected in this build.");
      return;
    }
    setBusy(true);
    const result = await promo.redeem(code);
    setBusy(false);
    setCodeOk(result.ok);
    setCodeMessage(result.message);
    if (result.ok && result.entitlement) {
      onEntitlement(result.entitlement);
      note("Pro unlocked", result.message);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 14 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader title="ReWakey Pro" subtitle="More ways to get up." />

      <View
        style={{
          borderRadius: 24,
          padding: 18,
          gap: 6,
          backgroundColor: theme.colors.accentSoft,
          borderWidth: 1,
          borderColor: theme.colors.accent,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name="sparkles" size={16} color={theme.colors.accent} />
          <Text style={{ color: theme.colors.accent, fontSize: 10.5, fontWeight: "900", letterSpacing: 1.6 }}>
            {pro ? "PRO IS ON" : "FREE PLAN"}
          </Text>
        </View>
        <Text style={{ color: theme.colors.text, fontSize: 22, fontWeight: "900", letterSpacing: -0.5 }}>
          {pro ? "Every feature is open." : "Wake up stronger."}
        </Text>
        <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 17 }}>
          {pro
            ? entitlement.label ?? "Unlocked on this phone."
            : "Alarms, missions and reliability stay free for everyone."}
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <Label>What Pro adds</Label>
        {FEATURES.map((feature) => (
          <View
            key={feature.title}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 11,
              backgroundColor: theme.colors.surface,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: theme.colors.border,
              padding: 11,
            }}
          >
            <Ionicons name={feature.icon} size={16} color={theme.colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800" }}>
                {feature.title}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                {feature.line}
              </Text>
            </View>
            {pro ? <Ionicons name="checkmark" size={16} color={theme.colors.success} /> : null}
          </View>
        ))}
      </View>

      {pro ? null : (
        <View style={{ gap: 8 }}>
          <Label>Choose a plan</Label>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {PRO_PLANS.map((item) => {
              const selected = planId === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    setPlanId(item.id);
                    setOutcome(null);
                  }}
                  style={{
                    flex: 1,
                    borderRadius: 16,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? theme.colors.accent : theme.colors.border,
                    backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surface,
                    padding: 12,
                    gap: 3,
                  }}
                >
                  <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "900" }}>
                    {item.name}
                  </Text>
                  <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: "900" }}>
                    {item.priceLabel}
                  </Text>
                  <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                    {item.perMonthLabel ?? "Billed monthly"}
                  </Text>
                  {item.savingLabel ? (
                    <Text style={{ color: theme.colors.success, fontSize: 10, fontWeight: "800" }}>
                      {item.savingLabel}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
            Payments open when Google Play Billing is connected. Nothing is charged now.
          </Text>
          <Button title="Payments open soon" onPress={() => undefined} disabled />
        </View>
      )}

      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name="ticket-outline" size={15} color={theme.colors.muted} />
          <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800", flex: 1 }}>
            Promo code
          </Text>
          <Pressable onPress={() => setPromoOpen((value) => !value)} hitSlop={10}>
            <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
              {promoOpen ? "Hide" : "Enter"}
            </Text>
          </Pressable>
        </View>
        {promoOpen ? (
          <View style={{ gap: 7 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TextInput
                value={code}
                onChangeText={(value) => {
                  setCode(value);
                  setCodeMessage(null);
                }}
                placeholder="Code"
                placeholderTextColor={theme.colors.muted}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={40}
                accessibilityLabel="Promo code"
                style={{
                  flex: 1,
                  color: theme.colors.text,
                  backgroundColor: theme.colors.surfaceAlt,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  paddingHorizontal: 10,
                  paddingVertical: 9,
                  fontSize: 13,
                }}
              />
              <Button title="Apply" compact disabled={busy || !code.trim()} onPress={redeem} />
            </View>
            {codeMessage ? (
              <Text style={{ color: codeOk ? theme.colors.success : theme.colors.danger, fontSize: 10.5 }}>
                {codeMessage}
              </Text>
            ) : null}
          </View>
        ) : null}
        <Divider />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.colors.muted, fontSize: 10.5, flex: 1 }}>
            Restore a past Google Play purchase.
          </Text>
          <Button title={busy ? "Checking…" : "Restore"} compact variant="ghost" disabled={busy} onPress={restore} />
        </View>
        {outcome && outcome.status !== "verified" ? (
          <Text style={{ color: theme.colors.danger, fontSize: 10.5, lineHeight: 15 }}>{outcome.message}</Text>
        ) : null}
      </Card>

      {!pro ? (
        <Card style={{ gap: 8 }}>
          <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800" }}>
            Need Pro for one day?
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
            Watch a short ad to open Pro for today.
          </Text>
          <Button
            title={busy ? "Please wait…" : "Watch an ad"}
            compact
            variant="soft"
            testID="pro-watch-ad"
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              const result = await claimRewardedProDay(settings, (patch) => {
                if (patch.entitlement) onEntitlement(patch.entitlement);
              });
              setBusy(false);
              note(result.ok ? "Pro updated" : "Reward not granted", result.message);
            }}
          />
        </Card>
      ) : null}

      <Card style={{ gap: 6 }}>
        <Label>Refer & Earn</Label>
        <ReferralCard account={account} compact />
      </Card>

      <View style={{ flexDirection: "row", justifyContent: "center", gap: 16 }}>
        {(["terms", "privacy", "refunds"] as const).map((id) => (
          <Text
            key={id}
            onPress={() => setLegal(id)}
            style={{ color: theme.colors.accent, fontSize: 10.5, fontWeight: "800" }}
          >
            {id === "terms" ? "Terms" : id === "privacy" ? "Privacy" : "Refunds"}
          </Text>
        ))}
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 9.5, textAlign: "center", lineHeight: 14 }}>
        {LEGACY_LIFETIME_NOTE} {PRO_THEMES.length} Pro themes are included.
      </Text>

      <LegalScreen visible={legal === "terms"} doc="terms" onClose={() => setLegal(null)} />
      <LegalScreen visible={legal === "privacy"} doc="privacy" onClose={() => setLegal(null)} />
      <LegalScreen visible={legal === "refunds"} doc="refunds" onClose={() => setLegal(null)} />
    </ScrollView>
  );
}
