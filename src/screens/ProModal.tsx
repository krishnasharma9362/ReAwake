import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Reveal } from "../components/motion";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Divider, Label } from "../components/ui";
import { ReferralCard } from "../components/ReferralCard";
import { note } from "../lib/feedback";
import { FREE_MISSION_LIMIT, MISSIONS, PRO_MISSION_LIMIT } from "../missions/catalog";
import { SOUNDS } from "../lib/sounds";
import { TIMER_THEMES } from "../lib/timerThemes";
import { TIMER_METHODS } from "../lib/timerMethods";
import { PRO_THEMES, isPro } from "../lib/premium";
import { canRedeemCodes, entitlementOf } from "../lib/entitlements";
import {
  LEGACY_LIFETIME_NOTE,
  PRO_PLANS,
  billingProvider,
  planById,
  type BillingPlanId,
  type PurchaseOutcome,
} from "../lib/billing";
import { promoService } from "../services/promo";
import { claimRewardedProDay } from "../services/rewardedPro";
import { THEMES, useTheme } from "../theme";
import type { Account, Entitlement, Settings } from "../types";
import { LegalScreen, type LegalDocId } from "./LegalScreen";

const BENEFITS = [
  ["🎯", "Wake-up Check", "Type a line after you dismiss"],
  ["🧩", "5 missions", "Stack missions on one alarm"],
  ["🔔", "All alarm sounds", `${SOUNDS.length} sounds, offline`],
  ["🌙", "All sleep tracks", "Every calm soundscape"],
  ["⏳", "Every focus method", `${TIMER_METHODS.length} methods`],
  ["🎨", "All looks", `${TIMER_THEMES.length} timers · ${PRO_THEMES.length} themes`],
] as const;

/** One short line under each benefit title. Kept to about eight words. */
const BENEFIT_LINES: string[] = [
  "Type a line after you dismiss",
  "Stack missions on one alarm",
  "Every alarm sound, works offline",
  "All calm sleep soundscapes",
  "All focus timers and methods",
  "Every timer look and theme",
];

export function ProModal({
  visible,
  settings,
  account,
  onEntitlement,
  onClose,
}: {
  visible: boolean;
  settings: Settings;
  account?: Account | null;
  onEntitlement: (entitlement: Entitlement) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const entitlement = entitlementOf(settings);
  const pro = isPro(settings);
  const [planId, setPlanId] = useState<BillingPlanId>("annual");
  const [outcome, setOutcome] = useState<PurchaseOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [legal, setLegal] = useState<LegalDocId | null>(null);
  const [promoOpen, setPromoOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeMessage, setCodeMessage] = useState<string | null>(null);
  const [codeOk, setCodeOk] = useState(false);
  const provider = billingProvider();
  const availability = provider.available();
  const plan = planById(planId);
  const promo = promoService();

  const buy = async () => {
    setBusy(true);
    setOutcome(await provider.purchase(planId));
    setBusy(false);
  };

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
    <Modal animationType="slide" visible={visible} presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <View
          style={{
            paddingTop: Math.max(insets.top, 8) + 4,
            paddingHorizontal: 18,
            paddingBottom: 9,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.accent, letterSpacing: 2.2, fontWeight: "900", fontSize: 10 }}>
              REWAKEY PRO
            </Text>
            <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: "900", marginTop: 1 }}>
              {pro ? "Pro is on" : "Wake up stronger"}
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            hitSlop={14}
            accessibilityLabel="Close"
            testID="pro-close"
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.colors.surfaceAlt,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Text style={{ color: theme.colors.text, fontSize: 17, lineHeight: 20 }}>×</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 14,
            paddingBottom: Math.max(insets.bottom, 16) + 26,
            gap: 13,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {pro ? (
            <Reveal>
              <Text style={{ color: theme.colors.success, fontSize: 11, fontWeight: "800" }}>
                Pro is active on this phone.
              </Text>
            </Reveal>
          ) : null}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {BENEFITS.map(([icon, title, line]) => (
              <View
                key={title}
                style={{
                  width: "48%",
                  flexGrow: 1,
                  backgroundColor: theme.colors.surface,
                  borderRadius: 13,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  padding: 10,
                  gap: 2,
                }}
              >
                <Text style={{ fontSize: 15 }}>{icon}</Text>
                <Text style={{ color: theme.colors.text, fontSize: 11.5, fontWeight: "800" }}>{title}</Text>
                <Text style={{ color: theme.colors.muted, fontSize: 9.5, lineHeight: 13 }}>
                  {BENEFIT_LINES[BENEFITS.findIndex((entry) => entry[1] === title)] ?? line}
                </Text>
              </View>
            ))}
          </View>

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
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={{ flex: 1, color: theme.colors.text, fontSize: 13, fontWeight: "900" }}>
                      {item.name}
                    </Text>
                    {item.id === "annual" ? (
                      <Text
                        style={{
                          color: theme.colors.accentText,
                          backgroundColor: theme.colors.accent,
                          borderRadius: 999,
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          fontSize: 8,
                          fontWeight: "900",
                        }}
                      >
                        BEST
                      </Text>
                    ) : null}
                  </View>
                  <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: "900" }}>
                    {item.priceLabel}
                  </Text>
                  {item.trialDays > 0 ? (null) : null}
                  {item.perMonthLabel ? (
                    <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800" }}>
                      {item.perMonthLabel}
                    </Text>
                  ) : (
                    <Text style={{ color: theme.colors.muted, fontSize: 10 }}>Billed monthly</Text>
                  )}
                  {item.savingLabel ? (
                    <Text style={{ color: theme.colors.success, fontSize: 10, fontWeight: "800" }}>
                      {item.savingLabel}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>

          <View style={{ gap: 3 }}>
            <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
              Payments coming soon
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
              {plan.id === "annual" ? "Yearly plan opens with Play Billing." : "Monthly plan opens with Play Billing."}
            </Text>
          </View>

          <Button
            title={busy ? "Checking…" : "Payments coming soon"}
            disabled
            onPress={buy}
          />

          <View style={{ flexDirection: "row", justifyContent: "center", gap: 14 }}>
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

          <Pressable
            onPress={() => setPromoOpen((value) => !value)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 9,
              paddingVertical: 9,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Text style={{ fontSize: 14 }}>🎟️</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>Redeem a promo code</Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10 }}>Add Pro days from a code.</Text>
            </View>
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>{promoOpen ? "▴" : "▾"}</Text>
          </Pressable>

          {promoOpen ? (
            <View style={{ gap: 7 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  value={code}
                  onChangeText={(value) => {
                    setCode(value);
                    setCodeMessage(null);
                  }}
                  placeholder="Enter"
                  placeholderTextColor={theme.colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={40}
                  accessibilityLabel="Redeem"
                  style={{
                    flex: 1,
                    color: theme.colors.text,
                    backgroundColor: theme.colors.surfaceAlt,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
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
              {promo.available ? null : (
                <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                  Promo codes unlock soon.
                </Text>
              )}
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, flex: 1 }}>
              Restore a past Google Play purchase.
            </Text>
            <Button title={busy ? "Checking…" : "Restore"} compact variant="ghost" disabled={busy} onPress={restore} />
          </View>
          {outcome && outcome.status === "failed" ? (
            <Text style={{ color: theme.colors.danger, fontSize: 10.5 }}>{outcome.message}</Text>
          ) : null}

          <View style={{ borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, padding: 11 }}>
            <ReferralCard account={account ?? null} compact />
          </View>

          {!pro ? (
            <View style={{ borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, padding: 11, gap: 6 }}>
              <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800" }}>
                Get Pro for one day
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
                Watch one short ad to add 24 hours of Pro.
              </Text>
              <Button
                title={busy ? "Please wait…" : "Watch an ad"}
                compact
                testID="pro-watch-ad"
                onPress={async () => {
                  setBusy(true);
                  const result = await claimRewardedProDay(settings, (patch) => {
                    if (patch.entitlement) onEntitlement(patch.entitlement);
                  });
                  setBusy(false);
                  note(result.ok ? "Pro updated" : "Reward not granted", result.message);
                }}
                disabled={busy}
              />
            </View>
          ) : null}

          
        </ScrollView>
      </View>

      <LegalScreen visible={legal === "terms"} doc="terms" onClose={() => setLegal(null)} />
      <LegalScreen visible={legal === "privacy"} doc="privacy" onClose={() => setLegal(null)} />
      <LegalScreen visible={legal === "refunds"} doc="refunds" onClose={() => setLegal(null)} />
    </Modal>
  );
}

function Box({ on }: { on: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: 18,
        height: 18,
        borderRadius: 5,
        borderWidth: 2,
        borderColor: on ? theme.colors.accent : theme.colors.border,
        backgroundColor: on ? theme.colors.accent : "transparent",
        alignItems: "center",
        justifyContent: "center",
        marginTop: 1,
      }}
    >
      {on ? <Text style={{ color: theme.colors.accentText, fontSize: 11, fontWeight: "900" }}>✓</Text> : null}
    </View>
  );
}

function link(color: string) {
  return { color, fontWeight: "800" as const, textDecorationLine: "underline" as const };
}

function OutcomeText({ outcome }: { outcome: PurchaseOutcome }) {
  const theme = useTheme();
  return (
    <View style={{ gap: 3, marginTop: 3 }}>
      <Text
        style={{
          color: outcome.status === "verified" ? theme.colors.success : theme.colors.danger,
          fontSize: 10.5,
          lineHeight: 15,
        }}
      >
        {outcome.message}
      </Text>
      {outcome.status === "unconfigured"
        ? outcome.missing.slice(0, 2).map((item) => (
            <Text key={item} style={{ color: theme.colors.muted, fontSize: 9.5 }}>
              · {item}
            </Text>
          ))
        : null}
    </View>
  );
}
