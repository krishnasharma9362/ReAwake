import { useEffect, useState } from "react";
import {
  AppState,
  Image,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button, Card, Divider, FadeIn, Label, ScreenHeader } from "../components/ui";
import { AboutScreen } from "./AboutScreen";
import { SupportScreen } from "./SupportScreen";
import { HelpScreen } from "./HelpScreen";
import { SUPPORT_EMAIL } from "../config";
import { SoundPicker } from "./SoundPicker";
import { DiagnosticsPage, ExtremePage, NotificationsPage, PermissionCard, StatusRow } from "./SettingsExtra";
import { TermsScreen } from "./TermsScreen";
import { LegalScreen, type LegalDocId } from "./LegalScreen";
import { ReferralCard } from "../components/ReferralCard";
import { APP_VERSION } from "../lib/version";
import { requestDeviceAdmin, disableDeviceAdmin } from "../lib/deviceAdmin";
import { showPrivacyOptions } from "../services/consent";
import { PRO_THEMES, WAKE_CHECK_FEATURE, isPro, themeLocked } from "../lib/premium";
import { THEMES, useTheme } from "../theme";
import { TIMER_THEMES } from "../lib/timerThemes";
import { MISSIONS, MISSION_CATEGORIES, missionsByCategory } from "../missions/catalog";
import { previewSound, stopSound } from "../lib/sound";
import { type EngineStatus, type SettingsTarget } from "../lib/alarmEngine";
import { alarmTime, pad } from "../lib/time";
import { SOUNDS, soundName } from "../lib/sounds";
import { pickCustomSound } from "../lib/pickSound";
import { confirmAction, note } from "../lib/feedback";
import {
  RELIABILITY_FACTS,
  SAMSUNG_HINT,
  askNotificationPermission,
  checkFromBoolean,
  notificationPermission,
  openAppSettings,
  openBatteryRequest,
  openExactAlarmSettings,
  openFullScreenSettings,
  openNotificationSettings,
  type CheckState,
  type PermissionState,
} from "../lib/reliability";
import type {
  Account,
  CustomSoundEntry,
  MissionId,
  Settings,
  SoundId,
  ThemeId,
} from "../types";

type Page =
  | "main"
  | "account"
  | "alarm"
  | "behaviour"
  | "extreme"
  | "reliability"
  | "diagnostics"
  | "notifications"
  | "sounds"
  | "missions"
  | "appearance"
  | "help";

const CALM_TRACKS: SoundId[] = [
  "forestRain",
  "rainyLoop",
  "deepFocus",
  "lofiChords",
  "softPiano",
  "oceanCalm",
];

export interface SettingsCounts {
  alarms: number;
  classes: number;
  wakeUps: number;
  focuses: number;
}

/**
 * Settings is a short menu of clear groups. Alarm behaviour, Extreme Wake,
 * reliability and diagnostics now live under one page: Alarm & Wake-up.
 */
export function SettingsScreen({
  settings,
  account,
  counts,
  notice,
  onSettings,
  onUpgrade,
  onTestRing,
  onTestNotification,
  onAddCustomSound,
  onRemoveCustomSound,
  onSignOut,
  onSignIn,
  onRename,
  onDeleteAccount,
  onReset,
  engine,
  onRefreshEngine,
  onOpenEngineSettings,
  onTestNativeAlarm,
  onFavouriteSound,
}: {
  settings: Settings;
  account: Account | null;
  counts: SettingsCounts;
  notice?: string | null;
  onSettings: (patch: Partial<Settings>) => void;
  onUpgrade: () => void;
  onTestRing: () => void;
  onTestNotification: () => void;
  onAddCustomSound: (entry: CustomSoundEntry) => void;
  onRemoveCustomSound: (soundId: SoundId) => void;
  onSignOut: () => void;
  onSignIn: () => void;
  onRename: (name: string) => void;
  onDeleteAccount: () => Promise<{ ok: boolean; message: string }>;
  onReset: () => void;
  engine?: EngineStatus | null;
  onRefreshEngine?: () => void;
  onOpenEngineSettings?: (kind: SettingsTarget) => void;
  onTestNativeAlarm?: () => void;
  onFavouriteSound?: (id: SoundId) => void;
}) {
  const theme = useTheme();
  const [stack, setStack] = useState<Page[]>(["main"]);
  const [termsOpen, setTermsOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [resumeTick, setResumeTick] = useState(0);
  const page = stack[stack.length - 1];

  const push = (next: Page) => setStack((current) => [...current, next]);
  const back = () => {
    stopSound();
    setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));
  };

  // A nested page pops its own stack. The home tab stays open, so Back never
  // closes the whole app from inside Settings.
  useEffect(() => {
    if (stack.length <= 1) return;
    const { BackHandler } = require("react-native") as typeof import("react-native");
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      stopSound();
      setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));
      return true;
    });
    return () => sub.remove();
  }, [stack.length]);

  // Coming back from an Android settings screen refreshes every real state.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status !== "active") return;
      setResumeTick((value) => value + 1);
      onRefreshEngine?.();
    });
    return () => sub.remove();
  }, [onRefreshEngine]);

  if (page === "main") {
    return (
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <FadeIn>
          <ScreenHeader title="Settings" />
        </FadeIn>

        {/* Account and data sit near the top, as one group. */}
        <FadeIn delay={20}>
          <Pressable
            onPress={() => push("account")}
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: theme.colors.border,
              padding: 14,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <View
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: theme.colors.accentSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: theme.colors.accent, fontWeight: "900", fontSize: 17 }}>
                {(account?.name ?? "R").slice(0, 1).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 15 }}>
                Account & Data
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                Profile, referral code and saved data.
              </Text>
            </View>
            <Text style={{ color: theme.colors.muted, fontSize: 16 }}>›</Text>
          </Pressable>
        </FadeIn>

        <FadeIn delay={40}>
          <Card style={{ paddingVertical: 4, paddingHorizontal: 0, gap: 0 }}>
            {MENU.map((item, index) => (
              <View key={item.id}>
                {index > 0 ? <Divider /> : null}
                <Pressable
                  onPress={() => push(item.id as Page)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 13,
                    paddingHorizontal: 16,
                  }}
                >
                  <View
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: theme.colors.surfaceAlt,
                    }}
                  >
                    <Text style={{ fontSize: 15 }}>{item.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "700" }}>
                      {item.title}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                      {item.subtitle}
                    </Text>
                  </View>
                  <Text style={{ color: theme.colors.muted, fontSize: 16 }}>›</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        </FadeIn>

        {!isPro(settings) ? (
          <FadeIn delay={60}>
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ fontSize: 16 }}>⭐</Text>
                <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800", flex: 1 }}>
                  ReWakey Pro
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 10 }}>Free plan</Text>
              </View>
              
              <Button title="See" compact onPress={onUpgrade} />
            </Card>
          </FadeIn>
        ) : null}

        <FadeIn delay={70}>
          <Card style={{ gap: 2, paddingVertical: 4 }}>
            <Text style={{ color: theme.colors.muted, fontSize: 9.5, letterSpacing: 1.2, fontWeight: "800", paddingHorizontal: 12, paddingTop: 5 }}>
              LEGAL
            </Text>
            <LinkRow icon="📄" title="Terms & Conditions" subtitle="Draft · owner/lawyer review" testID="settings-terms" onPress={() => setLegalDoc("terms")} />
            <Divider />
            <LinkRow icon="🔐" title="Privacy Policy" subtitle="Draft · what is stored" testID="settings-privacy" onPress={() => setLegalDoc("privacy")} />
            <Divider />
            <LinkRow icon="↩️" title="Refunds & Cancellation" subtitle="Draft · store rules" testID="settings-refunds" onPress={() => setLegalDoc("refunds")} />
            <Divider />
            <LinkRow icon="🛠️" title="Support" subtitle="Create and track requests" testID="settings-support" onPress={() => setSupportOpen(true)} />
            <Divider />
            <LinkRow icon="🔒" title="Privacy options (ads)" subtitle="Manage ad consent and personalised ads" onPress={() => void showPrivacyOptions()} />
          </Card>
        </FadeIn>

        {/* Help and About sit at the very bottom, as one group. */}
        <FadeIn delay={80}>
          <Card style={{ paddingVertical: 4, paddingHorizontal: 0 }}>
            <Pressable
              onPress={() => push("help")}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 13,
                paddingHorizontal: 16,
              }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.colors.surfaceAlt,
                }}
              >
                <Text style={{ fontSize: 15 }}>💬</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "700" }}>
                  Help & About
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                  Version {APP_VERSION} · help · licences
                </Text>
              </View>
              <Text style={{ color: theme.colors.muted, fontSize: 16 }}>›</Text>
            </Pressable>
          </Card>
        </FadeIn>

        <FadeIn delay={75}>
          <Card style={{ gap: 8 }}>
            
            <ToggleLine
              title="Uninstall protection"
              subtitle="Blocks uninstall until you turn it off."
              value={settings.uninstallProtectionEnabled === true}
              onChange={async (uninstallProtectionEnabled) => {
                if (uninstallProtectionEnabled) {
                  const ok = await requestDeviceAdmin();
                  if (ok) onSettings({ uninstallProtectionEnabled: true });
                } else {
                  await disableDeviceAdmin();
                  onSettings({ uninstallProtectionEnabled: false });
                }
              }}
            />
            <ToggleLine
              title="Anti-sleep"
              subtitle="Full-screen, loud volume, mission to stop."
              value={settings.antiSleepBypassEnabled !== false}
              onChange={(antiSleepBypassEnabled) => onSettings({ antiSleepBypassEnabled })}
            />
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
              A powered-off phone or safe mode still stops alarms.
            </Text>
          </Card>
        </FadeIn>

        

        <TermsScreen visible={termsOpen} onClose={() => setTermsOpen(false)} />
        <LegalScreen visible={legalDoc === "terms"} doc="terms" onClose={() => setLegalDoc(null)} />
        <LegalScreen visible={legalDoc === "privacy"} doc="privacy" onClose={() => setLegalDoc(null)} />
        <LegalScreen visible={legalDoc === "refunds"} doc="refunds" onClose={() => setLegalDoc(null)} />
        <HelpScreen visible={helpOpen} onClose={() => setHelpOpen(false)} />
        <AboutScreen visible={aboutOpen} onClose={() => setAboutOpen(false)} />
        <SupportScreen visible={supportOpen} account={account} onClose={() => setSupportOpen(false)} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 12 }}
      showsVerticalScrollIndicator={false}
    >
      <PageHeader title={PAGE_TITLES[page]} onBack={back} />

      {page === "account" ? (
                    <AccountDataPage
          account={account}
          counts={counts}
          settings={settings}
          onSignOut={onSignOut}
          onSignIn={onSignIn}
          onRename={onRename}
          onDeleteAccount={onDeleteAccount}
          onReset={onReset}
        />
      ) : null}

      {page === "alarm" ? (
        <AlarmHub
          engine={engine}
          settings={settings}
          onOpen={push}
          onUpgrade={onUpgrade}
        />
      ) : null}

      {page === "appearance" ? (
        <AppearancePage settings={settings} onSettings={onSettings} onUpgrade={onUpgrade} />
      ) : null}

      {page === "behaviour" ? (
        <BehaviourPage
          settings={settings}
          onSettings={onSettings}
          onTestRing={onTestRing}
          onTestNativeAlarm={onTestNativeAlarm}
          onUpgrade={onUpgrade}
        />
      ) : null}

      {page === "extreme" ? <ExtremePage settings={settings} onSettings={onSettings} /> : null}

      {page === "reliability" ? (
        <ReliabilityPage
          engine={engine}
          tick={resumeTick}
          onRefresh={onRefreshEngine}
          onOpen={onOpenEngineSettings}
          onTestRing={onTestRing}
          onTestNativeAlarm={onTestNativeAlarm}
          onReminders={() => push("notifications")}
        />
      ) : null}

      {page === "notifications" ? (
        <NotificationsPage
          settings={settings}
          onSettings={onSettings}
          notice={notice}
          onTest={onTestNotification}
          onOpen={onOpenEngineSettings}
          engine={engine}
        />
      ) : null}

      {page === "diagnostics" ? (
        <DiagnosticsPage
          engine={engine}
          notice={notice}
          onRefresh={onRefreshEngine}
          onOpen={onOpenEngineSettings}
          onTestNativeAlarm={onTestNativeAlarm}
          onTestRing={onTestRing}
        />
      ) : null}

      {page === "sounds" ? (
        <SoundsPage
          settings={settings}
          onSettings={onSettings}
          onAddCustomSound={onAddCustomSound}
          onRemoveCustomSound={onRemoveCustomSound}
          onUpgrade={onUpgrade}
          onFavouriteSound={onFavouriteSound}
        />
      ) : null}

      {page === "missions" ? (
        <MissionsPage settings={settings} onSettings={onSettings} onUpgrade={onUpgrade} />
      ) : null}

      {page === "help" ? (
        <HelpAboutPage
          counts={counts}
          onHelp={() => setHelpOpen(true)}
          onTerms={() => setTermsOpen(true)}
          onAbout={() => setAboutOpen(true)}
        />
      ) : null}

      <TermsScreen visible={termsOpen} onClose={() => setTermsOpen(false)} />
      <LegalScreen visible={legalDoc === "terms"} doc="terms" onClose={() => setLegalDoc(null)} />
      <LegalScreen visible={legalDoc === "privacy"} doc="privacy" onClose={() => setLegalDoc(null)} />
      <LegalScreen visible={legalDoc === "refunds"} doc="refunds" onClose={() => setLegalDoc(null)} />
      <HelpScreen visible={helpOpen} onClose={() => setHelpOpen(false)} />
      <AboutScreen visible={aboutOpen} onClose={() => setAboutOpen(false)} />
      <SupportScreen visible={supportOpen} account={account} onClose={() => setSupportOpen(false)} />
    </ScrollView>
  );
}

const PAGE_TITLES: Record<Exclude<Page, "main">, string> = {
  account: "Account & Data",
  alarm: "Alarm & Wake-up",
  behaviour: "Alarm behaviour",
  extreme: "Extreme Wake Mode",
  reliability: "Alarm reliability",
  diagnostics: "Diagnostics",
  notifications: "Notifications and reminders",
  sounds: "Sounds and audio",
  missions: "Missions and challenges",
  appearance: "Appearance and personalisation",
  help: "Help & About",
};

const MENU: { id: Page; icon: string; title: string; subtitle: string }[] = [
  {
    id: "alarm",
    icon: "⏰",
    title: "Alarm & Wake-up",
    subtitle: "Behaviour, Extreme Wake, reliability and diagnostics",
  },
  { id: "sounds", icon: "🔔", title: "Sounds and audio", subtitle: "Alarm sounds, your files, calm music" },
  {
    id: "missions",
    icon: "🎯",
    title: "Missions and challenges",
    subtitle: "Default mission, difficulty, Wake-up Check",
  },
  {
    id: "appearance",
    icon: "🎨",
    title: "Appearance and personalisation",
    subtitle: "Theme and timer look",
  },
];

function PageHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 4 }}>
      <Pressable
        onPress={onBack}
        hitSlop={10}
        accessibilityLabel="Back"
        testID="settings-back"
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Text style={{ color: theme.colors.text, fontSize: 16 }}>‹</Text>
      </Pressable>
      <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "800", flex: 1 }}>{title}</Text>
    </View>
  );
}

/** The one parent page for every alarm and wake-up setting. */
function AlarmHub({
  engine,
  settings,
  onOpen,
  onUpgrade,
}: {
  engine?: EngineStatus | null;
  settings: Settings;
  onOpen: (page: Page) => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  const pro = isPro(settings);
  const rows: { page: Page; icon: string; title: string; subtitle: string; state?: CheckState }[] = [
    {
      page: "behaviour",
      icon: "⏰",
      title: "Alarm behaviour",
      subtitle: "Snooze, vibration, ring length, test",
    },
    {
      page: "extreme",
      icon: "🔊",
      title: "Extreme Wake Mode",
      subtitle: "Start level, ramp time, maximum gain",
    },
    {
      page: "reliability",
      icon: "🛡️",
      title: "Alarm reliability",
      subtitle: "Notifications, exact alarms, full screen, battery",
      state: engine ? (engine.exactAllowed ? "allowed" : "attention") : "unknown",
    },
    {
      page: "diagnostics",
      icon: "🧪",
      title: "Diagnostics",
      subtitle: "Next alarm, schedule, registered alarms",
    },
  ];

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 4, paddingVertical: 4, paddingHorizontal: 0 }}>
        {rows.map((row, index) => (
          <View key={row.page}>
            {index > 0 ? <Divider /> : null}
            <Pressable
              onPress={() => onOpen(row.page)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 12,
                paddingHorizontal: 16,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 11,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.colors.surfaceAlt,
                }}
              >
                <Text style={{ fontSize: 15 }}>{row.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "700" }}>
                  {row.title}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                  {row.subtitle}
                </Text>
              </View>
              <Text style={{ color: theme.colors.muted, fontSize: 16 }}>›</Text>
            </Pressable>
          </View>
        ))}
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>At a glance</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <MiniStat label="Alarms" value={engine ? String(engine.registered.length) : "—"} />
          <MiniStat
            label="Exact"
            value={engine ? (engine.exactAllowed ? "On" : "Off") : "—"}
          />
          <MiniStat
            label="Battery"
            value={engine ? (engine.batteryUnrestricted ? "Free" : "Limited") : "—"}
          />
          <MiniStat
            label="Next"
            value={
              engine && engine.nextTriggerAt > 0
                ? new Date(engine.nextTriggerAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "None"
            }
          />
        </View>
        <Divider />
        <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, lineHeight: 17 }}>
          {pro
            ? "Wake-up Check is unlocked on this phone."
            : "Wake-up Check needs Pro. Alarms, missions and every reliability setting stay free."}
        </Text>
        {pro ? null : <Button title="See" compact variant="soft" onPress={onUpgrade} />}
      </Card>
    </View>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        minWidth: 104,
        flexGrow: 1,
        borderRadius: 12,
        paddingVertical: 9,
        paddingHorizontal: 11,
        backgroundColor: theme.colors.surfaceAlt,
        gap: 2,
      }}
    >
      <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 0.8, fontWeight: "800" }}>
        {label.toUpperCase()}
      </Text>
      <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>{value}</Text>
    </View>
  );
}

function AppearancePage({
  settings,
  onSettings,
  onUpgrade,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  const pro = isPro(settings);
  return (
    <Card style={{ gap: 10 }}>
      <Label>App theme</Label>
      
      {THEMES.map((option) => {
        const selected = settings.theme === option.id;
        const locked = themeLocked(option.id, pro);
        return (
          <Pressable
            key={option.id}
            onPress={() => {
              if (locked) {
                onUpgrade();
                return;
              }
              onSettings({ theme: option.id as ThemeId });
            }}
            style={{
              borderRadius: 13,
              padding: 9,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? option.colors.accent : theme.colors.border,
              backgroundColor: option.colors.bg,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              opacity: locked ? 0.72 : 1,
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 9,
                backgroundColor: option.colors.gradient[0],
                borderWidth: 2,
                borderColor: option.colors.accent,
              }}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ color: option.colors.text, fontWeight: "800", fontSize: 13 }}>
                {option.name}
                {PRO_THEMES.includes(option.id) ? " · Pro" : ""}
              </Text>
              <Text style={{ color: option.colors.muted, fontSize: 10 }}>{option.tagline}</Text>
            </View>
            <Text style={{ color: selected ? option.colors.accent : option.colors.muted, fontSize: 12 }}>
              {locked ? "🔒" : selected ? "✓" : ""}
            </Text>
          </Pressable>
        );
      })}
      <Divider />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Label>Timer look</Label>
        {!pro ? null : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {TIMER_THEMES.map((item) => {
          const selected = settings.timerTheme === item.id;
          const locked = item.pro && !pro;
          return (
            <Pressable
              key={item.id}
              onPress={() => (locked ? onUpgrade() : onSettings({ timerTheme: item.id }))}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 7,
                borderRadius: 999,
                backgroundColor: selected ? item.accent : theme.colors.surfaceAlt,
                borderWidth: 1,
                borderColor: selected ? item.accent : theme.colors.border,
                opacity: locked ? 0.5 : 1,
              }}
            >
              <Text
                style={{
                  color: selected ? item.buttonText : theme.colors.textSoft,
                  fontSize: 10,
                  fontWeight: "700",
                }}
              >
                {item.name}
                {locked ? " 🔒" : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}

function AccountDataPage({
  account,
  counts,
  settings,
  onSignOut,
  onSignIn,
  onRename,
  onDeleteAccount,
  onReset,
}: {
  account: Account | null;
  counts: SettingsCounts;
  settings: Settings;
  onSignOut: () => void;
  onSignIn: () => void;
  onRename: (name: string) => void;
  onDeleteAccount: () => Promise<{ ok: boolean; message: string }>;
  onReset: () => void;
}) {
  const theme = useTheme();
  const [name, setName] = useState(account?.name ?? "");
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <Label>Profile</Label>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          {account?.avatarUrl ? (
            <Image
              source={{ uri: account.avatarUrl }}
              accessibilityLabel="Google"
              style={{ width: 38, height: 38, borderRadius: 19 }}
            />
          ) : (
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: theme.colors.accentSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: theme.colors.accent, fontWeight: "900", fontSize: 16 }}>
                {(account?.name ?? "G").slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>
              {account ? account.name : "Guest"}
              {account?.method === "test" || account?.preview ? "  (TEST)" : ""}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
              {account?.method === "test" || account?.preview
                ? "Local test account · no server session"
                : account
                  ? "Google account · real profile"
                  : "No account needed"}
            </Text>
          </View>
        </View>
        <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
          {account
            ? "Profile is online. Alarms stay on this phone."
            : "Alarms work without an account."}
        </Text>
        {account ? null : <Button title="Sign in" compact onPress={onSignIn} />}
        <Divider />
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Your display name"
          placeholderTextColor={theme.colors.muted}
          maxLength={32}
          style={{
            backgroundColor: theme.colors.surfaceAlt,
            borderRadius: 12,
            color: theme.colors.text,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontSize: 14,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        />
        <Button title="Save name" compact onPress={() => onRename(name.trim() || "ReWakey User")} />
        <Divider />
        <Text style={{ color: theme.colors.text, fontSize: 13 }}>
          {account?.email || account?.phone || "No email saved"}
        </Text>
        {account?.referralCode ? (
          <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
            Referral code: {account.referralCode}
          </Text>
        ) : null}
        
        <Button
          title="Sign out"
          variant="danger"
          compact
          onPress={() =>
            confirmAction(
              "Sign out?",
              "Alarms and progress stay on this phone.",
              "Sign out",
              onSignOut,
            )
          }
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <ReferralCard account={account} compact />
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Saved on this phone</Label>
        {[
          ["Alarms", counts.alarms],
          ["Timetable entries", counts.classes],
          ["Wake-up records", counts.wakeUps],
          ["Focus sessions", counts.focuses],
          ["Your own sounds", settings.customSounds.length],
        ].map(([label, value]) => (
          <View key={String(label)} style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <Text style={{ color: theme.colors.textSoft, fontSize: 12 }}>{label}</Text>
            <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "700" }}>{value}</Text>
          </View>
        ))}
        <Divider />
        <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
          {account
            ? "Kept on this phone only. No cloud backup."
            : "Kept on this phone only. Uninstall removes it."}
        </Text>
        {account?.method === "test" || account?.preview ? (
          <Text style={{ color: theme.colors.danger, fontSize: 10.5, lineHeight: 15 }}>
            TEST account: this phone only, no server writes.
          </Text>
        ) : null}
      </Card>

      {account ? (
        <Card style={{ gap: 8 }}>
          <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>Delete account</Text>
          <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
            Removes your server profile. Local alarms stay.
          </Text>
          <Button
            title="Delete account"
            variant="danger"
            compact
            onPress={() =>
              confirmAction(
                "Delete account?",
                "Server profile and data will be removed. Local alarms stay. This cannot be undone.",
                "Delete account",
                () => {
                  void onDeleteAccount().then((result) => {
                    note(result.ok ? "Account deleted" : "Could not delete account", result.message);
                  });
                },
              )
            }
          />
        </Card>
      ) : null}

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
          Erase this phone
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
          Deletes alarms, timetable, progress and profile here.
        </Text>
        <Button
          title="Delete all data"
          variant="danger"
          compact
          onPress={() =>
            confirmAction(
              "Delete all data?",
              "All alarms, progress and your profile will be erased from this phone. This cannot be undone.",
              "Delete everything",
              onReset,
            )
          }
        />
      </Card>
    </View>
  );
}

function BehaviourPage({
  settings,
  onSettings,
  onTestRing,
  onTestNativeAlarm,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onTestRing: () => void;
  onTestNativeAlarm?: () => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <Label>Default snooze</Label>
        
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {[0, 5, 10, 15, 20].map((value) => (
            <ChipButton
              key={value}
              label={value === 0 ? "Off" : `${value} min`}
              selected={settings.defaultSnoozeMin === value}
              onPress={() =>
                onSettings({
                  defaultSnoozeMin: value,
                  defaultSnoozeLimit: value === 0 ? 0 : Math.max(1, settings.defaultSnoozeLimit),
                })
              }
            />
          ))}
        </View>
        {settings.defaultSnoozeMin > 0 ? (
          <>
            <Label>Snoozes allowed</Label>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[1, 2, 3, 5].map((value) => (
                <ChipButton
                  key={value}
                  label={String(value)}
                  selected={settings.defaultSnoozeLimit === value}
                  onPress={() => onSettings({ defaultSnoozeLimit: value })}
                />
              ))}
            </View>
          </>
        ) : null}
        <Divider />
        <ToggleLine
          title="Vibration"
          subtitle="Buzzes the phone while an alarm rings."
          value={settings.haptics}
          onChange={(haptics) => onSettings({ haptics })}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <ToggleLine
          title="Full-screen alarm"
          subtitle="Covers the lock screen and wakes the phone."
          value={settings.ringFullScreen}
          onChange={(ringFullScreen) => onSettings({ ringFullScreen })}
        />
        
        <Divider />
        <Label>Ring duration</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: -4 }}>
          Stops itself if the mission is unfinished.
        </Text>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {[1, 5, 10, 15, 30].map((value) => (
            <ChipButton
              key={value}
              label={`${value} min`}
              selected={settings.ringDurationMin === value}
              onPress={() => onSettings({ ringDurationMin: value })}
            />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 6 }}>
        <Label>Volume</Label>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 15 }}>🔊</Text>
          <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700", flex: 1 }}>
            Media volume
          </Text>
          <Text style={{ color: theme.colors.success, fontSize: 11, fontWeight: "800" }}>
            Always
          </Text>
        </View>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Climbs to max while ringing, then goes back.
        </Text>
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
          Test the alarm
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Play the alarm screen now, or ring for real.
        </Text>
        <Button title="Play test now" variant="soft" compact onPress={onTestRing} />
        {onTestNativeAlarm ? (
          <Button
            title="Real alarm in 30 seconds"
            variant="soft"
            compact
            onPress={onTestNativeAlarm}
          />
        ) : null}
      </Card>
    </View>
  );
}

/** Permission cards with real states and app-specific actions. */
function ReliabilityPage({
  engine,
  tick,
  onRefresh,
  onOpen,
  onTestRing,
  onTestNativeAlarm,
  onReminders,
}: {
  engine?: EngineStatus | null;
  tick: number;
  onRefresh?: () => void;
  /** Kept so a caller can still pass the engine settings opener. */
  onOpen?: (kind: SettingsTarget) => void;
  onTestRing: () => void;
  onTestNativeAlarm?: () => void;
  onReminders: () => void;
}) {
  const theme = useTheme();
  const [permission, setPermission] = useState<PermissionState>("unknown");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    notificationPermission().then((state) => {
      if (live) setPermission(state);
    });
    return () => {
      live = false;
    };
  }, [tick]);

  const ask = async () => {
    setBusy(true);
    setPermission(await askNotificationPermission());
    setBusy(false);
    onRefresh?.();
  };

  const notificationState: CheckState =
    engine?.notificationsAllowed === false
      ? "not_allowed"
      : engine?.notificationsAllowed === true
        ? "allowed"
        : checkFromBoolean(permission === "granted" ? true : permission === "denied" ? false : null);

  const exactState: CheckState = engine ? checkFromBoolean(engine.exactAllowed) : "unknown";
  const fullScreenState: CheckState = engine
    ? engine.sdk >= 34
      ? checkFromBoolean(engine.fullScreenAllowed)
      : "attention"
    : "unknown";
  const batteryState: CheckState = engine
    ? checkFromBoolean(engine.batteryUnrestricted)
    : "unknown";
  const samsung = (engine?.manufacturer ?? "").toLowerCase().includes("samsung");

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Label>Real engine state</Label>
          <View style={{ flex: 1 }} />
          <Pressable onPress={onRefresh} hitSlop={8}>
            <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>Refresh</Text>
          </Pressable>
        </View>
        
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Full-screen self-test</Label>
        <StatusRow
          label="Full-screen"
          on={engine ? engine.fullScreenAllowed : undefined}
          note={
            engine
              ? engine.fullScreenAllowed
                ? "Allowed. The alarm can cover the lock screen."
                : "Blocked. Allow it, then test again."
              : "Android build only."
          }
        />
        <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
          1. Lock the phone. 2. Tap Ring in 30s. 3. Screen wakes with the alarm.
        </Text>
        {engine && engine.sdk >= 34 && !engine.fullScreenAllowed ? (
          <Text style={{ color: theme.colors.danger, fontSize: 10.5, lineHeight: 15 }}>
            Android 14+ blocks the full-screen alarm until this is allowed.
          </Text>
        ) : null}
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Button
            title="Allow full-screen"
            compact
            variant="soft"
            onPress={async () => {
              const opened = await openFullScreenSettings();
              if (!opened) await openAppSettings();
              onRefresh?.();
            }}
          />
          <Button
            title="Ring in 30s"
            compact
            onPress={onTestNativeAlarm ?? onTestRing}
          />
        </View>
      </Card>

      <PermissionCard
        icon="🔔"
        title="Notifications"
        state={notificationState}
        summary="Shows the ringing alarm. Needed for a closed-app ring."
        note="Without this, an alarm cannot ring while the app is closed."
        actionLabel={permission === "granted" ? "Open notification settings" : busy ? "Asking…" : "Allow notifications"}
        onAction={async () => {
          if (permission === "granted") {
            await openNotificationSettings();
            return;
          }
          await ask();
        }}
        secondaryLabel="App info"
        onSecondary={() => void openAppSettings()}
      />

      <PermissionCard
        icon="⏰"
        title="Alarms"
        state={exactState}
        summary="Rings on the exact minute, even in Doze."
        note="When this is off, Android may move the alarm a few minutes later. It still rings."
        actionLabel={exactState === "allowed" ? "Manage" : "Enable"}
        onAction={async () => {
          const opened = await openExactAlarmSettings();
          if (!opened) await openAppSettings();
          onRefresh?.();
        }}
      />

      <PermissionCard
        icon="🖥️"
        title="Full-screen"
        state={fullScreenState}
        summary="Covers the lock screen on Android 14 and later."
        note={
          fullScreenState === "attention"
            ? "No separate permission on this Android version."
            : "Keep the Full-screen alarm switch in behaviour on too."
        }
        actionLabel={fullScreenState === "allowed" ? "Manage" : "Enable"}
        onAction={async () => {
          const opened = await openFullScreenSettings();
          if (!opened) await openAppSettings();
          onRefresh?.();
        }}
      />

      <PermissionCard
        icon="🔋"
        title="Battery"
        state={batteryState}
        summary="Keeps Android from delaying ReWakey's alarms."
        note={(samsung ? `${SAMSUNG_HINT} ` : "") + "This asks for ReWakey only, never for the whole phone."}
        actionLabel={batteryState === "allowed" ? "Manage" : "Fix"}
        onAction={async () => {
          await openBatteryRequest();
          onRefresh?.();
        }}
        secondaryLabel="App info"
        onSecondary={() => void openAppSettings()}
      />

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
          Reminders
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Bedtime, class and focus notices with a sound.
        </Text>
        <Button title="Reminder settings" variant="soft" compact onPress={onReminders} />
      </Card>

      <Card style={{ gap: 8 }}>
        
        {RELIABILITY_FACTS.map((line) => (
          <View key={line} style={{ flexDirection: "row", gap: 7 }}>
            <Text style={{ color: theme.colors.accent, fontSize: 11 }}>•</Text>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16, flex: 1 }}>
              {line}
            </Text>
          </View>
        ))}
        <Button title="Play test now" variant="soft" compact onPress={onTestRing} />
      </Card>
    </View>
  );
}

function SoundsPage({
  settings,
  onSettings,
  onAddCustomSound,
  onRemoveCustomSound,
  onUpgrade,
  onFavouriteSound,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onAddCustomSound: (entry: CustomSoundEntry) => void;
  onRemoveCustomSound: (soundId: SoundId) => void;
  onUpgrade: () => void;
  onFavouriteSound?: (id: SoundId) => void;
}) {
  const theme = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const mine = settings.customSounds;
  const freeCount = SOUNDS.filter((sound) => !sound.pro).length;

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <Label>Default alarm sound</Label>
        <Pressable
          onPress={() => setPickerOpen(true)}
          style={{
            backgroundColor: theme.colors.surfaceAlt,
            borderRadius: 13,
            padding: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            borderWidth: 1,
            borderColor: theme.colors.border,
          }}
        >
          <Text style={{ fontSize: 16 }}>🔔</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "700" }}>
              {soundName(settings.defaultSound)}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
              Used for every new alarm.
            </Text>
          </View>
          <Text style={{ color: theme.colors.accent, fontSize: 15 }}>›</Text>
        </Pressable>
        
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>My sounds</Label>
        {mine.length === 0 ? (null) : (
          mine.map((sound) => (
            <View key={sound.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Pressable
                onPress={() => previewSound(sound.id)}
                hitSlop={6}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.colors.surfaceAlt,
                }}
              >
                <Text style={{ fontSize: 10, color: theme.colors.textSoft }}>▶</Text>
              </Pressable>
              <Text style={{ color: theme.colors.text, flex: 1, fontSize: 12 }}>{sound.name}</Text>
              <Pressable onPress={() => onRemoveCustomSound(sound.id)} hitSlop={6}>
                <Text style={{ color: theme.colors.danger, fontSize: 11, fontWeight: "700" }}>Remove</Text>
              </Pressable>
            </View>
          ))
        )}
        <Button
          title="Add your own sound"
          compact
          variant="soft"
          onPress={async () => {
            const picked = await pickCustomSound();
            if (picked) onAddCustomSound(picked);
          }}
        />
        
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Favourite sounds</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          {settings.favouriteSounds.length === 0
            ? "Star sounds to find them fast."
            : `${settings.favouriteSounds.length} saved at the top of the picker.`}
        </Text>
        <Divider />
        <Label>Focus music</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Plays under your focus timer.
        </Text>
        <TrackRow value={settings.focusMusic} onPick={(focusMusic) => onSettings({ focusMusic })} />
        <Divider />
        <Label>Sleep soundscape</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Plays on the sleep screen.
        </Text>
        <TrackRow value={settings.sleepTrack} onPick={(sleepTrack) => onSettings({ sleepTrack })} />
      </Card>

      <SoundPicker
        visible={pickerOpen}
        sound={settings.defaultSound}
        pro={isPro(settings)}
        favourites={settings.favouriteSounds}
        onFavourite={onFavouriteSound}
        onPick={(defaultSound) => onSettings({ defaultSound })}
        onAddCustomSound={onAddCustomSound}
        onRemoveCustomSound={onRemoveCustomSound}
        onClose={() => setPickerOpen(false)}
        onUpgrade={() => {
          setPickerOpen(false);
          onUpgrade();
        }}
      />
    </View>
  );
}

function TrackRow({ value, onPick }: { value: SoundId; onPick: (id: SoundId) => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {CALM_TRACKS.map((id) => {
        const selected = value === id;
        return (
          <Pressable
            key={id}
            onPress={() => {
              onPick(id);
              void previewSound(id);
            }}
            style={{
              paddingHorizontal: 10,
              paddingVertical: 7,
              borderRadius: 999,
              backgroundColor: selected ? theme.colors.accent : theme.colors.surfaceAlt,
              borderWidth: 1,
              borderColor: selected ? theme.colors.accent : theme.colors.border,
            }}
          >
            <Text
              style={{
                color: selected ? theme.colors.accentText : theme.colors.textSoft,
                fontSize: 10,
                fontWeight: "700",
              }}
            >
              {soundName(id)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function MissionsPage({
  settings,
  onSettings,
  onUpgrade,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  const pro = isPro(settings);
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <Label>Default mission</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Added to each new alarm.
        </Text>
        {MISSION_CATEGORIES.map((category) => (
          <View key={category.name} style={{ gap: 5 }}>
            <Text style={{ color: theme.colors.muted, fontSize: 9.5, fontWeight: "800", letterSpacing: 0.8 }}>
              {category.icon} {category.name.toUpperCase()}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {missionsByCategory(category.name).map((mission) => (
                <Pressable
                  key={mission.id}
                  onPress={() => onSettings({ defaultMission: mission.id as MissionId })}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor:
                      settings.defaultMission === mission.id ? theme.colors.accent : theme.colors.surfaceAlt,
                    borderWidth: 1,
                    borderColor:
                      settings.defaultMission === mission.id ? theme.colors.accent : theme.colors.border,
                  }}
                >
                  <Text
                    style={{
                      color:
                        settings.defaultMission === mission.id
                          ? theme.colors.accentText
                          : theme.colors.textSoft,
                      fontSize: 11,
                      fontWeight: "700",
                    }}
                  >
                    {mission.emoji} {mission.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        <Divider />
        <Label>Default difficulty</Label>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {([1, 2, 3] as const).map((level) => (
            <ChipButton
              key={level}
              label={level === 1 ? "Easy" : level === 2 ? "Normal" : "Hard"}
              selected={settings.defaultDifficulty === level}
              onPress={() => onSettings({ defaultDifficulty: level })}
            />
          ))}
        </View>
        <Divider />
        <ToggleLine
          title="Surprise"
          subtitle="Rotates missions from this alarm's own list."
          value={settings.surpriseMissions}
          onChange={(surpriseMissions) => onSettings({ surpriseMissions })}
        />
      </Card>

      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800", flex: 1 }}>
            Wake-up Check
          </Text>
          <Text
            style={{
              color: theme.colors.accentText,
              backgroundColor: theme.colors.accent,
              fontSize: 9,
              fontWeight: "800",
              paddingHorizontal: 6,
              paddingVertical: 1,
              borderRadius: 999,
            }}
          >
            PRO
          </Text>
        </View>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Type a quote after you dismiss the alarm.
        </Text>
        <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
          Status: {pro ? "Unlocked on this phone" : "Locked on the free plan"}
        </Text>
        {pro ? null : <Button title="See Pro" compact onPress={onUpgrade} />}
      </Card>
    </View>
  );
}

function HelpAboutPage({
  counts,
  onHelp,
  onTerms,
  onAbout,
}: {
  counts: SettingsCounts;
  onHelp: () => void;
  onTerms: () => void;
  onAbout: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 6 }}>
        <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800" }}>
          ReWakey Alarm {APP_VERSION}
        </Text>
        
        <Divider />
        <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
          Support: {SUPPORT_EMAIL}
        </Text>
        
      </Card>

      <Card style={{ gap: 4, paddingVertical: 4 }}>
        <LinkRow icon="💬" title="Help" subtitle="Answers and the support inbox" testID="settings-help" onPress={onHelp} />
        <Divider />
        <LinkRow icon="🌅" title="About" subtitle="Our story and a review inbox" testID="settings-about" onPress={onAbout} />
        <Divider />
        <LinkRow
          icon="📄"
          title="Terms and privacy"
          subtitle="Plain terms, privacy and refunds"
          testID="settings-terms-privacy"
          onPress={onTerms}
        />
      </Card>
    </View>
  );
}

function LinkRow({
  icon,
  title,
  subtitle,
  testID,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  testID?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9 }}
    >
      <Text style={{ fontSize: 15 }}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>{title}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10, marginTop: 1 }}>{subtitle}</Text>
      </View>
      <Text style={{ color: theme.colors.muted, fontSize: 16 }}>›</Text>
    </Pressable>
  );
}

function ChipButton({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: selected ? theme.colors.accent : theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: selected ? theme.colors.accent : theme.colors.border,
      }}
    >
      <Text
        style={{
          color: selected ? theme.colors.accentText : theme.colors.textSoft,
          fontSize: 12,
          fontWeight: "700",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function ToggleLine({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontWeight: "700", fontSize: 13 }}>{title}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 15 }}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
        thumbColor={value ? theme.colors.accentText : theme.colors.muted}
      />
    </View>
  );
}
