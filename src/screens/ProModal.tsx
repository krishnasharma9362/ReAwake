import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Divider, Label } from "../components/ui";
import { ReferralCard } from "../components/ReferralCard";
import { note } from "../lib/feedback";
import { FREE_MISSION_LIMIT, MISSIONS, PRO_MISSION_LIMIT } from "../missions/catalog";
import { SOUNDS } from "../lib/sounds";
import { TIMER_THEMES } from "../lib/timerThemes";
import { TIMER_METHODS } from "../lib/timerMethods";
import { PRO_THEMES, TEST_UNLOCK_ENABLED, isPro } from "../lib/premium";
import {
  FREE_ENTITLEMENT,
  canRedeemCodes,
  entitlementOf,
  testEntitlement,
  withEntitlement,
} from "../lib/entitlements";
import {
  LEGACY_LIFETIME_NOTE,
  PREVIEW_PRICE_LABEL,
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
  const [consent, setConsent] = useState(false);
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
    if (!consent) {
      setOutcome({
        status: "failed",
        message: "Accept the purchase terms before you continue.",
      } as PurchaseOutcome);
      return;
    }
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
            accessibilityLabel="Close Pro page"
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
            <View style={{ gap: 4 }}>
              <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
                {entitlement.source === "purchase"
                  ? "Google Play purchase"
                  : entitlement.source === "promo"
                    ? entitlement.label ?? "Promo code"
                    : "Developer test unlock"}{" "}
                · every Pro feature is open.
              </Text>
              {entitlement.source !== "purchase" ? (
                <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                  This is not a paid subscription. No payment was made.
                </Text>
              ) : null}
            </View>
          ) : (
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
              More missions, every sound and the tools that make mornings stick.
            </Text>
          )}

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
                <Text style={{ color: theme.colors.muted, fontSize: 9.5, lineHeight: 13 }}>{line}</Text>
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
                  {item.trialDays > 0 ? (
                    <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800" }}>
                      {item.trialDays}-day free trial
                    </Text>
                  ) : null}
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

          <View style={{ gap: 4 }}>
            <Text style={{ color: theme.colors.textSoft, fontSize: 10.5, lineHeight: 15 }}>
              {plan.id === "annual"
                ? `₹149 × 12 = ₹1,788; you pay ₹1,299. ${plan.blurb}`
                : plan.blurb}{" "}
              {plan.id === "monthly" ? "Google Play charges ₹149 after 2 days. " : "No free trial on yearly. "}
              {PREVIEW_PRICE_LABEL}.
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 9.5 }}>
              Product: {plan.productId} · renews automatically · cancel in Google Play.
            </Text>
          </View>

          <Pressable onPress={() => setConsent(!consent)} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
            <Box on={consent} />
            <Text style={{ color: theme.colors.textSoft, fontSize: 10.5, lineHeight: 15, flex: 1 }}>
              I accept the{" "}
              <Text onPress={() => setLegal("terms")} style={link(theme.colors.accent)}>Terms</Text>,{" "}
              <Text onPress={() => setLegal("privacy")} style={link(theme.colors.accent)}>Privacy Policy</Text>{" "}
              and{" "}
              <Text onPress={() => setLegal("refunds")} style={link(theme.colors.accent)}>Refund Policy</Text>.
            </Text>
          </Pressable>

          <Button
            title={busy ? "Opening…" : `Continue · ${plan.priceLabel}`}
            disabled={busy || !consent}
            onPress={buy}
          />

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
            <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "700", flex: 1 }}>
              Have a redeem code?
            </Text>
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
                  placeholder="Enter code"
                  placeholderTextColor={theme.colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={40}
                  accessibilityLabel="Redeem code"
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
              {!promo.available ? (
                <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                  Codes are disabled in this build. The server checks expiry, limits and abuse.
                </Text>
              ) : TEST_UNLOCK_ENABLED ? (
                <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                  TEST: code {`"1"`} unlocks Pro in this test channel only.
                </Text>
              ) : null}
            </View>
          ) : null}

          <View
            style={{
              borderRadius: 14,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.border,
              padding: 11,
              gap: 4,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ color: theme.colors.text, fontSize: 11.5, fontWeight: "800", flex: 1 }}>
                {availability.state === "ready" ? "Google Play is ready" : "Billing is not connected"}
              </Text>
              <Button title={busy ? "Checking…" : "Restore"} compact variant="ghost" disabled={busy} onPress={restore} />
            </View>
            <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14 }}>
              {availability.state === "ready"
                ? "Store prices and periods are shown at checkout."
                : availability.reason}
            </Text>
            {outcome ? <OutcomeText outcome={outcome} /> : null}
          </View>

          <View style={{ borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, padding: 11 }}>
            <ReferralCard account={account ?? null} compact />
          </View>

          {!pro ? (
            <View style={{ borderRadius: 14, borderWidth: 1, borderColor: theme.colors.border, padding: 11, gap: 6 }}>
              <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                Watch one ad for 24 hours of Pro
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14 }}>
                Granted after server verification. Stacks up to 3 days.
              </Text>
              <Button
                title="Watch ad"
                compact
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

          <View style={{ flexDirection: "row", justifyContent: "center", gap: 14 }}>
            {(["terms", "privacy", "refunds"] as const).map((id) => (
              <Text key={id} onPress={() => setLegal(id)} style={{ color: theme.colors.muted, fontSize: 10, textDecorationLine: "underline" }}>
                {id === "terms" ? "Terms" : id === "privacy" ? "Privacy" : "Refunds"}
              </Text>
            ))}
          </View>

          {TEST_UNLOCK_ENABLED ? (
            <View style={{ borderRadius: 12, borderWidth: 1, borderColor: theme.colors.accent, padding: 10, gap: 6 }}>
              <Text style={{ color: theme.colors.accent, fontSize: 9, fontWeight: "900", letterSpacing: 1 }}>
                TEST CHANNEL
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  title="Enable test Pro"
                  compact
                  onPress={() => {
                    onEntitlement(testEntitlement());
                    note("Pro unlocked for testing", "No payment was made.");
                  }}
                />
                {pro ? (
                  <Button
                    title="Remove"
                    compact
                    variant="ghost"
                    onPress={() => onEntitlement(FREE_ENTITLEMENT)}
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          <Text style={{ color: theme.colors.muted, fontSize: 9.5, lineHeight: 14, textAlign: "center" }}>
            {LEGACY_LIFETIME_NOTE} No card details are collected by ReWakey.
          </Text>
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
