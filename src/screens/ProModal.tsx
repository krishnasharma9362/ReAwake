import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../components/ui";
import { note } from "../lib/feedback";
import { FREE_MISSION_LIMIT, MISSIONS, PRO_MISSION_LIMIT } from "../missions/catalog";
import { SOUNDS, soundsByCategory } from "../lib/sounds";
import { TIMER_THEMES } from "../lib/timerThemes";
import { TIMER_METHODS } from "../lib/timerMethods";
import { PRO_THEMES, TEST_UNLOCK_ENABLED } from "../lib/premium";
import {
  FREE_ENTITLEMENT,
  canRedeemCodes,
  entitlementOf,
  promoEntitlement,
  redemptionProvider,
  testEntitlement,
  withEntitlement,
} from "../lib/entitlements";
import {
  PREVIEW_PRICE_LABEL,
  PRO_PLANS,
  PURCHASE_TERMS,
  billingProvider,
  planById,
} from "../lib/billing";
import { TEST_FEATURES } from "../lib/testChannels";
import { THEMES, useTheme } from "../theme";
import type { BillingPlanId, PurchaseOutcome } from "../lib/billing";
import type { Entitlement, Settings } from "../types";

/** Real counts, read from the same lists the gates use. */
const FREE_SOUNDS = SOUNDS.filter((sound) => !sound.pro).length;
const FREE_CALM = ["Nature", "Gentle", "Lo-fi", "Study"].reduce(
  (total, category) =>
    total +
    soundsByCategory(category as Parameters<typeof soundsByCategory>[0]).filter(
      (sound) => !sound.pro,
    ).length,
  0,
);
const CALM_TRACKS = ["Nature", "Gentle", "Lo-fi", "Study"].reduce(
  (total, category) => total + soundsByCategory(category as Parameters<typeof soundsByCategory>[0]).length,
  0,
);

/** Each line is a real difference between the two plans. */
const ROWS: { label: string; free: string; pro: string }[] = [
  { label: "Wake-up Check", free: "Locked", pro: "Included" },
  { label: "Missions on one alarm", free: `${FREE_MISSION_LIMIT}`, pro: `${PRO_MISSION_LIMIT}` },
  { label: "Wake-up games", free: `All ${MISSIONS.length}`, pro: `All ${MISSIONS.length}` },
  { label: "Alarm sounds", free: `${FREE_SOUNDS} free`, pro: `All ${SOUNDS.length}` },
  { label: "Sleep soundscapes", free: `${FREE_CALM} free`, pro: `All ${CALM_TRACKS}` },
  { label: "Themes", free: `${THEMES.length - PRO_THEMES.length}`, pro: `All ${THEMES.length}` },
  { label: "Focus methods", free: "1", pro: `All ${TIMER_METHODS.length}` },
  { label: "Full-screen timer looks", free: "1", pro: `All ${TIMER_THEMES.length}` },
  { label: "Pomodoro breaks", free: "Basic", pro: "Full cycle" },
  { label: "Ads", free: "None", pro: "None" },
];

const PALETTE = ["#5FE3C0", "#8FB6FF", "#C9A5FF", "#FF9A5A"];

export function ProModal({
  visible,
  settings,
  onEntitlement,
  onClose,
}: {
  visible: boolean;
  settings: Settings;
  onEntitlement: (entitlement: Entitlement) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const entitlement = entitlementOf(settings);
  const pro = entitlement.source !== "free";
  const [step, setStep] = useState<"plans" | "review">("plans");
  const [planId, setPlanId] = useState<BillingPlanId>("annual");
  const [outcome, setOutcome] = useState<PurchaseOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [codeMessage, setCodeMessage] = useState<string | null>(null);
  const provider = billingProvider();
  const availability = provider.available();
  const plan = planById(planId);
  const canRedeem = canRedeemCodes();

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
    const service = redemptionProvider();
    if (!service) {
      setCodeMessage("Promo codes are not available in this build.");
      return;
    }
    setBusy(true);
    const result = await service.redeem(code);
    setBusy(false);
    setCodeMessage(result.message);
    if (result.ok && result.entitlement) {
      onEntitlement(result.entitlement);
      note("Pro unlocked", result.message);
    }
  };

  const statusLine =
    entitlement.source === "test"
      ? "Pro unlocked — Developer test"
      : entitlement.source === "promo"
        ? entitlement.label ?? "Pro unlocked — Promotional code"
        : entitlement.source === "purchase"
          ? "Pro unlocked — Google Play purchase"
          : "Free plan";

  return (
    <Modal animationType="slide" visible={visible} presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <View
          style={{
            paddingTop: Math.max(insets.top, 8) + 4,
            paddingHorizontal: 18,
            paddingBottom: 8,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ color: theme.colors.accent, letterSpacing: 2.2, fontWeight: "800", fontSize: 11 }}>
              REAWAKE PRO
            </Text>
            {entitlement.source !== "free" ? (
              <View
                style={{
                  paddingHorizontal: 7,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: theme.colors.accentSoft,
                }}
              >
                <Text style={{ color: theme.colors.accent, fontSize: 9, fontWeight: "800" }}>
                  {statusLine}
                </Text>
              </View>
            ) : null}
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
            paddingTop: 16,
            paddingBottom: Math.max(insets.bottom, 16) + 28,
            gap: 14,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {step === "review" ? (
            <ReviewPlan
              plan={plan}
              onBack={() => setStep("plans")}
              onContinue={buy}
              busy={busy}
              outcome={outcome}
            />
          ) : (
            <>
              {pro ? (
                <View style={{ gap: 6 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 26, fontWeight: "900", lineHeight: 32 }}>
                    Pro is on
                  </Text>
                  <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 19 }}>
                    {statusLine}. Every Pro feature is open: all {SOUNDS.length} alarm sounds, every calm
                    track, every focus method, every timer look, Aurora and Ember, Wake-up Check and the
                    full Pomodoro cycle.
                  </Text>
                  {entitlement.source !== "purchase" ? (
                    <View
                      style={{
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: theme.colors.accentSoft,
                        backgroundColor: theme.colors.surface,
                        padding: 12,
                        gap: 4,
                      }}
                    >
                      <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                        This is not a paid subscription
                      </Text>
                      <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
                        {entitlement.source === "test"
                          ? "The developer test unlock is on. It is a local flag and no payment was made."
                          : "The promotional code is active. No payment was made."}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={{ gap: 6 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 26, fontWeight: "900", lineHeight: 32 }}>
                    Choose your Pro plan
                  </Text>
                  <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 19 }}>
                    See the plan, the price source and the terms before you continue. Google Play shows
                    the local price at checkout.
                  </Text>
                </View>
              )}

              {/* Plan cards. Prices come from the store only. */}
              <View style={{ gap: 8 }}>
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
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                        backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surface,
                        padding: 13,
                        gap: 3,
                      }}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Text style={{ flex: 1, color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>
                          {item.name}
                        </Text>
                        <Text
                          style={{
                            color: selected ? theme.colors.accent : theme.colors.muted,
                            fontSize: 12,
                            fontWeight: "800",
                          }}
                        >
                          {PREVIEW_PRICE_LABEL} · Test preview
                        </Text>
                      </View>
                      <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
                        {item.period}
                        {item.recurring ? " · renews automatically" : " · one-time purchase"}
                        {item.trialDays > 0 ? ` · ${item.trialDays}-day trial` : " · no trial configured"}
                      </Text>
                      <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                        {item.blurb}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Button title={`Review ${plan.name}`} onPress={() => setStep("review")} />

              <Text style={{ color: theme.colors.muted, fontSize: 10, textAlign: "center", lineHeight: 15 }}>
                No price is shown because no store product is loaded. No payment can be taken in this
                build.
              </Text>

              {/* What Pro opens. */}
              <View
                style={{
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  backgroundColor: theme.colors.surface,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    paddingVertical: 10,
                    paddingHorizontal: 13,
                    backgroundColor: theme.colors.surfaceAlt,
                  }}
                >
                  <Text style={{ flex: 1, color: theme.colors.muted, fontSize: 9, letterSpacing: 1.2, fontWeight: "800" }}>
                    FEATURE
                  </Text>
                  <Text style={{ width: 62, textAlign: "center", color: theme.colors.muted, fontSize: 9, letterSpacing: 1.2, fontWeight: "800" }}>
                    FREE
                  </Text>
                  <Text style={{ width: 78, textAlign: "center", color: theme.colors.accent, fontSize: 9, letterSpacing: 1.2, fontWeight: "800" }}>
                    PRO
                  </Text>
                </View>
                {ROWS.map((row, index) => (
                  <View
                    key={row.label}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingVertical: 9,
                      paddingHorizontal: 13,
                      borderTopWidth: index === 0 ? 0 : 1,
                      borderTopColor: theme.colors.border,
                    }}
                  >
                    <Text style={{ flex: 1, color: theme.colors.text, fontSize: 11.5, lineHeight: 16 }}>
                      {row.label}
                    </Text>
                    <Text style={{ width: 62, textAlign: "center", color: theme.colors.textSoft, fontSize: 11 }}>
                      {row.free}
                    </Text>
                    <View style={{ width: 78, alignItems: "center", paddingVertical: 2, borderRadius: 8, backgroundColor: theme.colors.accentSoft }}>
                      <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800", textAlign: "center" }}>
                        {row.pro}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Store availability, stated plainly. */}
              <View
                style={{
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                  backgroundColor: theme.colors.surface,
                  padding: 12,
                  gap: 5,
                }}
              >
                <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                  {availability.state === "ready" ? "Google Play Billing is ready" : "Google Play Billing is not configured"}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
                  {availability.state === "ready"
                    ? "Prices and periods come from Google Play."
                    : availability.reason}
                </Text>
                <Button
                  title={busy ? "Checking…" : "Restore purchases"}
                  compact
                  variant="ghost"
                  disabled={busy}
                  onPress={restore}
                />
                {outcome ? <OutcomeText outcome={outcome} /> : null}
              </View>

              {/* Promo code, when a provider exists. */}
              {canRedeem ? (
                <View
                  style={{
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surface,
                    padding: 12,
                    gap: 8,
                  }}
                >
                  <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                    Have a promo code?
                  </Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TextInput
                      value={code}
                      onChangeText={(value) => {
                        setCode(value);
                        setCodeMessage(null);
                      }}
                      placeholder="Enter code"
                      placeholderTextColor={theme.colors.muted}
                      autoCapitalize="none"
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
                        paddingVertical: 8,
                        fontSize: 13,
                      }}
                    />
                    <Button title="Redeem" compact disabled={busy || code.trim().length === 0} onPress={redeem} />
                  </View>
                  {codeMessage ? (
                    <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                      {codeMessage}
                    </Text>
                  ) : null}
                  {TEST_FEATURES ? (
                    <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 15 }}>
                      TEST: the code 1 unlocks Pro. A real campaign uses a secure backend for expiry,
                      usage limits, revocation and abuse checks.
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {/* Developer testing. Test channel only. */}
              {TEST_UNLOCK_ENABLED ? (
                <View
                  style={{
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: theme.colors.accent,
                    backgroundColor: theme.colors.surface,
                    padding: 12,
                    gap: 8,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <View
                      style={{
                        paddingHorizontal: 7,
                        paddingVertical: 2,
                        borderRadius: 6,
                        backgroundColor: theme.colors.accent,
                      }}
                    >
                      <Text style={{ color: theme.colors.accentText, fontSize: 9, fontWeight: "900", letterSpacing: 1 }}>
                        TEST
                      </Text>
                    </View>
                    <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                      Developer Testing
                    </Text>
                  </View>
                  <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
                    A local switch for checking the Pro experience. It is not a purchase and it is
                    removed from production builds.
                  </Text>
                  <Button
                    title={pro ? "Enable Pro on this device" : "Enable Pro on this device"}
                    compact
                    onPress={() => {
                      onEntitlement(testEntitlement());
                      note("Pro unlocked for testing", "No payment was made. This is the test channel.");
                    }}
                  />
                  {pro ? (
                    <Button
                      title="Disable Test Pro"
                      compact
                      variant="ghost"
                      onPress={() => {
                        onEntitlement(FREE_ENTITLEMENT);
                        setOutcome(null);
                        setCodeMessage("Test Pro is off. Pro features are locked again.");
                      }}
                    />
                  ) : null}
                </View>
              ) : null}

              {/* Reset any non-purchased unlock so free can be tested again. */}
              {pro && entitlement.source !== "purchase" ? (
                <Button
                  title="Remove test entitlement"
                  variant="ghost"
                  onPress={() => {
                    onEntitlement(FREE_ENTITLEMENT);
                    setCodeMessage("Test entitlement removed. You are on the free plan.");
                    note("Free plan restored", "Pro locks are back on.");
                  }}
                />
              ) : null}

              <Text style={{ color: theme.colors.muted, fontSize: 10, textAlign: "center", lineHeight: 15 }}>
                Pro is a digital product. A real purchase needs Google Play Billing and a server that
                verifies the purchase token before Pro switches on.
              </Text>
            </>
          )}

          {step === "plans" && pro ? (
            <Button title="Back to my alarms" variant="soft" onPress={onClose} />
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

function OutcomeText({ outcome }: { outcome: PurchaseOutcome }) {
  const theme = useTheme();
  const text =
    outcome.status === "verified"
      ? outcome.message
      : outcome.status === "pending"
        ? outcome.message
        : outcome.status === "cancelled"
          ? outcome.message
          : outcome.message;
  return (
    <View style={{ gap: 4, marginTop: 4 }}>
      <Text style={{ color: outcome.status === "verified" ? theme.colors.success : theme.colors.danger, fontSize: 11, fontWeight: "700", lineHeight: 16 }}>
        {text}
      </Text>
      {outcome.status === "unconfigured"
        ? outcome.missing.map((item) => (
            <Text key={item} style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 15 }}>
              · {item}
            </Text>
          ))
        : null}
    </View>
  );
}

/** Plan review: price source, duration, features and terms before any checkout. */
function ReviewPlan({
  plan,
  busy,
  outcome,
  onBack,
  onContinue,
}: {
  plan: ReturnType<typeof planById>;
  busy: boolean;
  outcome: PurchaseOutcome | null;
  onBack: () => void;
  onContinue: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <Pressable onPress={onBack} hitSlop={10}>
        <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "800" }}>‹ Back to plans</Text>
      </Pressable>
      <Text style={{ color: theme.colors.text, fontSize: 24, fontWeight: "900" }}>{plan.name}</Text>

      <View
        style={{
          borderRadius: 16,
          borderWidth: 1,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          padding: 14,
          gap: 8,
        }}
      >
        <Row label="Plan" value={plan.name} />
        <Row label="Price" value={`${PREVIEW_PRICE_LABEL} · test preview`} />
        <Row label="Covers" value={plan.period} />
        <Row label="Renewal" value={plan.recurring ? "Renews automatically until cancelled" : "One payment, no renewal"} />
        <Row label="Trial" value={plan.trialDays > 0 ? `${plan.trialDays} days` : "No trial configured"} />
        <Row label="Product id" value={plan.productId} />
        <Row label="Type" value="Digital in-app Pro features" />
        <Row label="Cancel" value={plan.recurring ? "Google Play > Payments and subscriptions" : "Not applicable"} />
      </View>

      <Text style={{ color: theme.colors.muted, fontSize: 10, letterSpacing: 1.4, fontWeight: "800" }}>
        INCLUDED
      </Text>
      <View style={{ gap: 4 }}>
        {["Wake-up Check", "All alarm sounds and calm tracks", "Every focus method and timer look", "Aurora and Ember themes", "Up to 5 missions on one alarm"].map((item) => (
          <Text key={item} style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
            ✓ {item}
          </Text>
        ))}
      </View>

      <Text style={{ color: theme.colors.muted, fontSize: 10, letterSpacing: 1.4, fontWeight: "800" }}>
        TERMS
      </Text>
      <View style={{ gap: 4 }}>
        {PURCHASE_TERMS.map((item) => (
          <Text key={item} style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
            · {item}
          </Text>
        ))}
      </View>

      <Button title={busy ? "Opening checkout…" : "Continue to Google Play checkout"} disabled={busy} onPress={onContinue} />

      {outcome ? <OutcomeText outcome={outcome} /> : null}

      <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 15, textAlign: "center" }}>
        ReAwake never collects card details. Payment is handled only by Google Play.
      </Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <Text style={{ width: 82, color: theme.colors.muted, fontSize: 11 }}>{label}</Text>
      <Text style={{ flex: 1, color: theme.colors.text, fontSize: 11.5, lineHeight: 16 }}>{value}</Text>
    </View>
  );
}
