import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemeContext } from "../theme";
import { isPro } from "../lib/premium";
import { withEntitlement } from "../lib/entitlements";
import { TEST_FEATURES } from "../lib/testChannels";
import { APP_VERSION } from "../lib/version";
import { LEGAL_ENTITY } from "../config";
import { supportTicketService } from "../services/support";
import { referralService } from "../services/referral";
import type { Account, AppSettings, EngineStatus } from "../types";

interface Props {
  settings: AppSettings;
  account: Account | null;
  counts: { alarms: number; classes: number; wakeUps: number; focuses: number };
  onSettings: (value: Partial<AppSettings>) => void;
  onUpgrade: () => void;
  onSignOut: () => void;
  onSignIn: () => void;
  onRename: (name: string) => void;
  onDeleteAccount: () => Promise<{ ok: boolean; message?: string }>;
  onReset: () => void;
  onTestRing: () => void;
  onAddCustomSound: (sound: { id: string; name: string; uri: string }) => void;
  onRemoveCustomSound: (id: string) => void;
  onFavouriteSound: (soundId: string) => void;
  engine: EngineStatus | null;
  onRefreshEngine: () => void;
  onOpenEngineSettings: () => void;
  onTestNativeAlarm: () => void;
  notice: string | null;
  onTestNotification: () => void;
}

export function SettingsScreen(props: Props) {
  const {
    settings,
    account,
    counts,
    onSettings,
    onUpgrade,
    onSignOut,
    onSignIn,
    onRename,
    onDeleteAccount,
    onReset,
    onTestRing,
    onAddCustomSound,
    onRemoveCustomSound,
    onFavouriteSound,
    engine,
    onRefreshEngine,
    onOpenEngineSettings,
    onTestNativeAlarm,
    notice,
    onTestNotification,
  } = props;

  const pro = isPro(settings);
  const [nameDraft, setNameDraft] = useState(account?.name ?? "");
  const [showDeviceProtection, setShowDeviceProtection] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showReferral, setShowReferral] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [referralStatus, setReferralStatus] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(account?.name ?? "");
  }, [account?.name]);

  const saveName = () => {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    onRename(trimmed);
  };

  const toggle = (key: keyof AppSettings, value: boolean) => {
    onSettings({ [key]: value } as Partial<AppSettings>);
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Text style={{ fontSize: 24, fontWeight: "800" }}>Settings</Text>

      {/* Account */}
      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 16, fontWeight: "700" }}>Account</Text>
        {account ? (
          <View style={{ gap: 8 }}>
            <Text>
              {account.name ?? "Signed in"}
              {account.email ? ` · ${account.email}` : ""}
            </Text>
            {TEST_FEATURES ? (
              <Text style={{ color: "#d97706", fontWeight: "700" }}>TEST account</Text>
            ) : null}
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder="Display name"
              style={{ borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 8 }}
            />
            <Pressable onPress={saveName} style={{ padding: 8 }}>
              <Text>Save name</Text>
            </Pressable>
            <Pressable onPress={onSignOut} style={{ padding: 8 }}>
              <Text>Sign out</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                Alert.alert("Delete account", "This cannot be undone.", [
                  { text: "Cancel", style: "cancel" },
                  {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                      const result = await onDeleteAccount();
                      if (!result.ok) Alert.alert("Delete failed", result.message ?? "Try again.");
                    },
                  },
                ]);
              }}
              style={{ padding: 8 }}
            >
              <Text style={{ color: "#dc2626" }}>Delete account</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable onPress={onSignIn} style={{ padding: 8 }}>
            <Text>Sign in</Text>
          </Pressable>
        )}
      </View>

      {/* Pro */}
      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 16, fontWeight: "700" }}>Pro</Text>
        <Text>{pro ? "Active" : "Free"}</Text>
        {!pro ? (
          <Pressable onPress={onUpgrade} style={{ padding: 8 }}>
            <Text>Upgrade</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Referral */}
      <View style={{ gap: 8 }}>
        <Pressable onPress={() => setShowReferral((v) => !v)} style={{ padding: 8 }}>
          <Text style={{ fontWeight: "700" }}>Referral {showReferral ? "▾" : "▸"}</Text>
        </Pressable>
        {showReferral ? (
          <View style={{ gap: 8 }}>
            <TextInput
              value={referralCode}
              onChangeText={setReferralCode}
              placeholder="Enter referral code"
              autoCapitalize="characters"
              style={{ borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 8 }}
            />
            <Pressable
              onPress={async () => {
                if (!account) return;
                const result = await referralService(account).claimReferral(referralCode.trim());
                setReferralStatus(result.message);
              }}
              style={{ padding: 8 }}
            >
              <Text>Claim referral</Text>
            </Pressable>
            {referralStatus ? <Text>{referralStatus}</Text> : null}
          </View>
        ) : null}
      </View>

      {/* Support */}
      <View style={{ gap: 8 }}>
        <Pressable onPress={() => setShowSupport((v) => !v)} style={{ padding: 8 }}>
          <Text style={{ fontWeight: "700" }}>Support {showSupport ? "▾" : "▸"}</Text>
        </Pressable>
        {showSupport ? <SupportPanel account={account} /> : null}
      </View>

      {/* Device protection */}
      <View style={{ gap: 8 }}>
        <Pressable onPress={() => setShowDeviceProtection((v) => !v)} style={{ padding: 8 }}>
          <Text style={{ fontWeight: "700" }}>Device protection {showDeviceProtection ? "▾" : "▸"}</Text>
        </Pressable>
        {showDeviceProtection ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text>Uninstall protection</Text>
              <Switch
                value={!!settings.uninstallProtection}
                onValueChange={(value) => toggle("uninstallProtection", value)}
              />
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text>Anti-sleep bypass</Text>
              <Switch
                value={!!settings.antiSleepBypass}
                onValueChange={(value) => toggle("antiSleepBypass", value)}
              />
            </View>
            <Text style={{ fontSize: 12, color: "#666" }}>
              Uninstall protection uses Android Device Admin. Powering off the phone, safe mode,
              force-stop by the owner, and deactivating device admin cannot be prevented.
            </Text>
          </View>
        ) : null}
      </View>

      {/* Legal */}
      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 16, fontWeight: "700" }}>Legal</Text>
        <Text style={{ fontSize: 12 }}>{LEGAL_ENTITY}</Text>
      </View>

      {/* Diagnostics */}
      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 16, fontWeight: "700" }}>Diagnostics</Text>
        <Text>Version {APP_VERSION}</Text>
        <Text>Alarms: {counts.alarms}</Text>
        <Text>Classes: {counts.classes}</Text>
        <Text>Wake-ups: {counts.wakeUps}</Text>
        <Text>Focus sessions: {counts.focuses}</Text>
        {notice ? <Text>{notice}</Text> : null}
        <Pressable onPress={onTestRing} style={{ padding: 8 }}>
          <Text>Test ring</Text>
        </Pressable>
        <Pressable onPress={onTestNotification} style={{ padding: 8 }}>
          <Text>Test notification</Text>
        </Pressable>
        <Pressable onPress={onTestNativeAlarm} style={{ padding: 8 }}>
          <Text>Test native alarm</Text>
        </Pressable>
      </View>

      <Pressable onPress={onReset} style={{ padding: 8 }}>
        <Text style={{ color: "#dc2626" }}>Reset all data</Text>
      </Pressable>
    </ScrollView>
  );
}

function SupportPanel({ account }: { account: Account | null }) {
  return <SupportScreen account={account} />;
}
