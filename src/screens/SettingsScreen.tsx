import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import type { ScrollViewInstance } from "react-native";
import {
  AppState,
  Image,
  Modal,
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
import { ExtremePage, NotificationsPage, PermissionCard, StatusRow } from "./SettingsExtra";
import { TermsScreen } from "./TermsScreen";
import { LegalScreen, type LegalDocId } from "./LegalScreen";
import { ReferralCard } from "../components/ReferralCard";
import { PrivacyScreen } from "./PrivacyScreen";
import { APP_VERSION } from "../lib/version";
import {
  requestDeviceAdmin,
  disableDeviceAdmin,
  isDeviceAdminActive,
  watchDeviceAdmin,
} from "../lib/deviceAdmin";
import { PRO_THEMES, WAKE_CHECK_FEATURE, isPro, themeLocked } from "../lib/premium";
import { THEME_DEFS, VARIANTS, buildTheme, themeDef, useTheme } from "../theme";
import * as DocumentPicker from "expo-document-picker";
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
  autostartHelp,
  openAppSettings,
  openAutostartSettings,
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
  ThemeVariant,
} from "../types";

const BLACK_MARK = require("../../assets/brand-mark-black.png");
const WHITE_MARK = require("../../assets/brand-mark-white.png");

type Page =
  | "main"
  | "account"
  | "alarm"
  | "behaviour"
  | "extreme"
  | "reliability"
  | "notifications"
  | "sounds"
  | "missions"
  | "appearance"
  | "referral"
  | "privacy"
  | "help";

const FOCUS_TRACKS: SoundId[] = ["deepFocus", "lofiChords", "softPiano", "lofiStudy", "nightDesk", "lakedawn"];
const SLEEP_TRACKS: SoundId[] = ["forestRain", "rainyLoop", "oceanCalm", "quietRoom", "brownNoise", "stillWater"];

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
  const [adminActive, setAdminActive] = useState(false);
  const [stack, setStack] = useState<Page[]>(["main"]);
  const [termsOpen, setTermsOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocId | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [resumeTick, setResumeTick] = useState(0);
  const [adminMessage, setAdminMessage] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void isDeviceAdminActive().then((value) => {
      if (live) setAdminActive(value);
    });
    return () => {
      live = false;
    };
  }, [resumeTick]);

  // Android reports the real Device Admin state after the system dialog
  // closes, and again when it is changed in the phone settings.
  useEffect(() => {
    const stop = watchDeviceAdmin((active) => {
      setAdminActive(active);
      setAdminMessage(active ? "On. Android confirmed device admin." : "Off. Device admin is not active.");
    });
    return stop;
  }, []);
  const page = stack[stack.length - 1];
  const scrollRef = useRef<ScrollViewInstance>(null);

  // A new page always opens at the top. Without this, the scroll position of
  // the previous page stayed, so a short page opened halfway down.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [page]);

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
    const groupLabel = {
      color: theme.colors.muted,
      fontSize: 10,
      letterSpacing: 1.6,
      fontWeight: "800" as const,
      marginLeft: 4,
      marginBottom: -4,
    };
    return (
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 12 }}
        showsVerticalScrollIndicator={false}
      >
        <FadeIn>
          <ScreenHeader title="Settings" subtitle="Alarm, app and account." />
        </FadeIn>

        <FadeIn delay={20}>
          <Text style={groupLabel}>ACCOUNT</Text>
        </FadeIn>
        <FadeIn delay={20}>
          <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0 }}>
            <Pressable
              onPress={() => push("account")}
              testID="settings-account"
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
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: theme.colors.accentSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: theme.colors.accent, fontWeight: "900", fontSize: 16 }}>
                  {(account?.name ?? "R").slice(0, 1).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 14.5 }}>
                  {account ? account.name : "Account"}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                  {account ? "Profile and saved data." : "Sign in to sync your score."}
                </Text>
              </View>
              <RowChevron />
            </Pressable>
            <Divider inset />
            <LinkRow
              icon="sparkles"
              title="Subscription"
              subtitle={isPro(settings) ? "Pro is on." : "Free plan. See what Pro adds."}
              testID="settings-subscription"
              onPress={onUpgrade}
            />
            <Divider inset />
            <LinkRow
              icon="gift"
              title="Refer & Earn"
              subtitle="Invite a friend, both get Pro days."
              testID="settings-referral"
              onPress={() => push("referral")}
            />
          </Card>
        </FadeIn>

        <FadeIn delay={40}>
          <Text style={groupLabel}>ALARM</Text>
        </FadeIn>
        <FadeIn delay={40}>
          <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0 }}>
            <LinkRow
              icon="musical-notes"
              title="Alarm sound"
              subtitle={`${soundName(settings.defaultSound)} · all sounds.`}
              testID="settings-sounds"
              onPress={() => push("sounds")}
            />
            <Divider inset />
            <LinkRow
              icon="time"
              title="Snooze and ring"
              subtitle={`Snooze ${settings.defaultSnoozeMin === 0 ? "off" : `${settings.defaultSnoozeMin} min`} · ring ${settings.ringDurationMin} min.`}
              testID="settings-behaviour"
              onPress={() => push("behaviour")}
            />
            <Divider inset />
            <LinkRow
              icon="volume-high"
              title="Volume and ramp"
              subtitle="Start quiet, climb to the maximum."
              testID="settings-extreme"
              onPress={() => push("extreme")}
            />
            <Divider inset />
            <LinkRow
              icon="flag"
              title="Missions"
              subtitle="Default mission and Wake-up Check."
              testID="settings-missions"
              onPress={() => push("missions")}
            />
            <Divider inset />
            <LinkRow
              icon="shield-checkmark"
              title="Alarm reliability"
              subtitle={
                engine
                  ? engine.exactAllowed
                    ? "Exact alarms are allowed."
                    : "One fix is needed."
                  : "Check the phone settings."
              }
              testID="settings-reliability"
              onPress={() => push("reliability")}
            />
            <Divider inset />
            <LinkRow
              icon="notifications"
              title="Reminders"
              subtitle="Bedtime and upcoming alarm notices."
              testID="settings-notifications"
              onPress={() => push("notifications")}
            />
          </Card>
        </FadeIn>

        <FadeIn delay={60}>
          <Text style={groupLabel}>APPEARANCE</Text>
        </FadeIn>
        <FadeIn delay={60}>
          <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0 }}>
            <LinkRow
              icon="color-palette"
              title="Theme and logo"
              subtitle={`${theme.name} · ${theme.variant === "mixed" ? "Mixed" : theme.variant === "light" ? "Light" : "Dark"}.`}
              testID="settings-appearance"
              onPress={() => push("appearance")}
            />
          </Card>
        </FadeIn>

        <FadeIn delay={80}>
          <Text style={groupLabel}>SUPPORT</Text>
        </FadeIn>
        <FadeIn delay={80}>
          <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0 }}>
            <LinkRow
              icon="chatbubbles"
              title="Support"
              subtitle="Create and track a request."
              testID="settings-support"
              onPress={() => setSupportOpen(true)}
            />
            <Divider inset />
            <LinkRow
              icon="help-circle"
              title="Help"
              subtitle="Short answers to common questions."
              testID="settings-help"
              onPress={() => setHelpOpen(true)}
            />
          </Card>
        </FadeIn>

        <FadeIn delay={100}>
          <Text style={groupLabel}>LEGAL</Text>
        </FadeIn>
        <FadeIn delay={100}>
          <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0 }}>
            <LinkRow
              icon="document-text"
              title="Terms & Conditions"
              subtitle="What you agree to."
              testID="settings-terms"
              onPress={() => setLegalDoc("terms")}
            />
            <Divider inset />
            <LinkRow
              icon="lock-closed"
              title="Privacy Policy"
              subtitle="What is stored and why."
              testID="settings-privacy"
              onPress={() => setLegalDoc("privacy")}
            />
            <Divider inset />
            <LinkRow
              icon="refresh"
              title="Refunds & Cancellation"
              subtitle="Store rules for a refund."
              testID="settings-refunds"
              onPress={() => setLegalDoc("refunds")}
            />
            <Divider inset />
            <LinkRow
              icon="options"
              title="Privacy choices"
              subtitle="Ad consent and personalised ads."
              testID="settings-privacy-choices"
              onPress={() => push("privacy")}
            />
          </Card>
        </FadeIn>

        <FadeIn delay={120}>
          <Text style={groupLabel}>ABOUT</Text>
        </FadeIn>
        <FadeIn delay={120}>
          <Card style={{ paddingVertical: 0, paddingHorizontal: 0, gap: 0 }}>
            <LinkRow
              icon="information-circle"
              title="About ReWakey"
              subtitle={`Version ${APP_VERSION}.`}
              testID="settings-about"
              onPress={() => setAboutOpen(true)}
            />
          </Card>
        </FadeIn>

        <FadeIn delay={140}>
          <Card style={{ gap: 10, paddingHorizontal: 0, paddingVertical: 12 }}>
            <View style={{ paddingHorizontal: ROW_PAD, gap: 10 }}>
            <ToggleLine
              icon="shield-checkmark"
              title="Uninstall protection"
              subtitle={adminActive ? "On. Android confirmed device admin." : "Off. Tap the switch to activate."}
              value={adminActive}
              testID="uninstall-protection-switch"
              onChange={async (wanted) => {
                if (wanted) {
                  setAdminMessage("Opening Android device admin…");
                  const ok = await requestDeviceAdmin();
                  setAdminActive(ok);
                  onSettings({ uninstallProtectionEnabled: ok });
                  const text = ok
                    ? "On. Android confirmed device admin."
                    : "Not turned on. Tap Activate on the Android screen, then come back.";
                  setAdminMessage(text);
                  note(ok ? "Uninstall protection on" : "Not turned on", text);
                } else {
                  const ok = await disableDeviceAdmin();
                  const active = ok ? false : await isDeviceAdminActive();
                  setAdminActive(active);
                  onSettings({ uninstallProtectionEnabled: active });
                  const text = active
                    ? "Still on. Turn it off in Android Settings → Security → Device admin apps."
                    : "Off. Device admin is not active.";
                  setAdminMessage(text);
                  note(active ? "Still on" : "Uninstall protection off", text);
                }
              }}
            />
            {adminMessage ? (
              <Text testID="uninstall-protection-status" style={{ color: theme.colors.textSoft, fontSize: 10.5, lineHeight: 15 }}>
                {adminMessage}
              </Text>
            ) : null}
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
              To turn it on yourself: open ReWakey Settings, tap the Uninstall protection switch, then tap Activate on the Android screen. To turn it off: tap the switch again, or open Android Settings, Security, Device admin apps, ReWakey, Deactivate.
            </Text>
            <ToggleLine
              icon="moon"
              title="Anti-sleep"
              subtitle="Full screen and loud sound until a mission is done."
              value={settings.antiSleepBypassEnabled !== false}
              onChange={(antiSleepBypassEnabled) => onSettings({ antiSleepBypassEnabled })}
            />
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
              A powered-off phone still stops alarms.
            </Text>
            </View>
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
      ref={scrollRef}
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 12 }}
      showsVerticalScrollIndicator={false}
    >
      <PageHeader title={PAGE_TITLES[page]} onBack={back} />

      {page === "account" ? (
                    <AccountDataPage
          account={account}
          counts={counts}
          settings={settings}
          onSettings={onSettings}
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
          notice={notice}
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

      {page === "referral" ? (
        <Card style={{ gap: 8 }}>
          <ReferralCard account={account} />
          <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
            A friend who joins with your code gives you both Pro days.
          </Text>
        </Card>
      ) : null}

      {page === "privacy" ? (
        <PrivacyScreen
          settings={settings}
          onSettings={onSettings}
          onOpenPolicy={() => setLegalDoc("privacy")}
        />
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
  notifications: "Notifications and reminders",
  sounds: "Sounds and audio",
  missions: "Missions and challenges",
  appearance: "Theme and logo",
  referral: "Refer & Earn",
  privacy: "Privacy choices",
  help: "Help & About",
};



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
                gap: ROW_GAP,
                paddingVertical: 11,
                paddingHorizontal: ROW_PAD,
              }}
            >
              <View
                style={{
                  width: ICON_BOX,
                  height: ICON_BOX,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.colors.surfaceAlt,
                }}
              >
                <Text style={{ fontSize: 18 }}>{row.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>
                  {row.title}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }} numberOfLines={1}>
                  {row.subtitle}
                </Text>
              </View>
              <RowChevron />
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
  const [preview, setPreview] = useState<ThemeId | null>(null);
  const chosen = themeDef(settings.theme);
  const premiumChosen = PRO_THEMES.includes(settings.theme);

  const pick = (id: ThemeId) => {
    if (themeLocked(id, pro)) {
      setPreview(id);
      return;
    }
    const variant = id === "light" ? "light" : id === "dark" ? "dark" : settings.themeVariant;
    onSettings({ theme: id, themeVariant: variant });
  };

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <Label>Free themes</Label>
        {THEME_DEFS.filter((entry) => !entry.pro).map((option) => {
          const selected = settings.theme === option.id;
          const colours = buildTheme(option.id, option.id === "light" ? "light" : "dark");
          return (
            <Pressable
              key={option.id}
              onPress={() => pick(option.id)}
              testID={`theme-${option.id}`}
              style={{
                borderRadius: 14,
                padding: 10,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? theme.colors.accent : theme.colors.border,
                backgroundColor: colours.colors.bg,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colours.colors.surface,
                  borderWidth: 2,
                  borderColor: colours.colors.accent,
                }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colours.colors.text, fontWeight: "800", fontSize: 13 }}>
                  {option.name}
                </Text>
                <Text style={{ color: colours.colors.muted, fontSize: 10 }}>{option.tagline}</Text>
              </View>
              {selected ? (
                <Text style={{ color: colours.colors.accent, fontSize: 13, fontWeight: "900" }}>✓</Text>
              ) : null}
            </Pressable>
          );
        })}
        <Divider />
        <ToggleLine
          icon="phone-portrait"
          title="Follow phone setting"
          subtitle="Uses Daylight by day and Nightfall at night."
          value={settings.themeFollowSystem}
          onChange={(themeFollowSystem) => onSettings({ themeFollowSystem })}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Pro themes</Label>
        {THEME_DEFS.filter((entry) => entry.pro).map((option) => {
          const selected = settings.theme === option.id;
          const locked = themeLocked(option.id, pro);
          const colours = buildTheme(option.id, settings.themeVariant === "light" ? "light" : "dark");
          return (
            <Pressable
              key={option.id}
              onPress={() => pick(option.id)}
              testID={`theme-${option.id}`}
              style={{
                borderRadius: 14,
                padding: 10,
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? colours.colors.accent : theme.colors.border,
                backgroundColor: colours.colors.bg,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: colours.colors.gradient[0],
                  borderWidth: 2,
                  borderColor: colours.colors.accent,
                }}
              />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colours.colors.text, fontWeight: "800", fontSize: 13 }}>
                  {option.name}
                </Text>
                <Text style={{ color: colours.colors.muted, fontSize: 10 }}>{option.tagline}</Text>
              </View>
              <Text
                style={{
                  color: locked ? theme.colors.muted : colours.colors.accent,
                  fontSize: 10,
                  fontWeight: "800",
                }}
              >
                {locked ? "PREVIEW" : selected ? "✓" : "APPLY"}
              </Text>
            </Pressable>
          );
        })}

        {premiumChosen && pro ? (
          <>
            <Divider inset />
            <Label>Look</Label>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {VARIANTS.map((variant) => {
                const on = settings.themeVariant === variant.id;
                return (
                  <Pressable
                    key={variant.id}
                    onPress={() => onSettings({ themeVariant: variant.id })}
                    testID={`variant-${variant.id}`}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      borderRadius: 11,
                      alignItems: "center",
                      backgroundColor: on ? theme.colors.accent : theme.colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: on ? theme.colors.accent : theme.colors.border,
                    }}
                  >
                    <Text
                      style={{
                        color: on ? theme.colors.accentText : theme.colors.textSoft,
                        fontSize: 11,
                        fontWeight: "800",
                      }}
                    >
                      {variant.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
              Mixed keeps light cards with a dark bar.
            </Text>
          </>
        ) : null}
        {pro ? null : (
          <Pressable onPress={onUpgrade} style={{ paddingVertical: 4 }}>
            <Text style={{ color: theme.colors.accent, fontSize: 11.5, fontWeight: "800" }}>
              Preview is free. Unlock to apply.
            </Text>
          </Pressable>
        )}
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>App logo</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
          The launcher icon and the in-app mark.
        </Text>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {(["black", "white"] as const).map((logo) => {
            const selected = (pro ? settings.appLogo : "black") === logo;
            const locked = logo === "white" && !pro;
            return (
              <Pressable
                key={logo}
                onPress={() => {
                  if (locked) {
                    onUpgrade();
                    return;
                  }
                  onSettings({ appLogo: logo });
                }}
                testID={`logo-${logo}`}
                style={{
                  flex: 1,
                  borderRadius: 14,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? theme.colors.accent : theme.colors.border,
                  backgroundColor: theme.colors.surfaceAlt,
                  padding: 10,
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Image
                  source={logo === "black" ? BLACK_MARK : WHITE_MARK}
                  style={{ width: 54, height: 54, borderRadius: 14 }}
                />
                <Text style={{ color: theme.colors.text, fontSize: 11, fontWeight: "800" }}>
                  {logo === "black" ? "Black mark" : "White mark"}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 9.5 }}>
                  {locked ? "Pro only" : selected ? "In use" : "Use this"}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14 }}>
          The splash screen and the notification icon keep the brand mark.
        </Text>
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Timer look</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {TIMER_THEMES.map((item) => {
            const selected = settings.timerTheme === item.id;
            const locked = item.pro && !pro;
            return (
              <Pressable
                key={item.id}
                onPress={() => (locked ? onUpgrade() : onSettings({ timerTheme: item.id }))}
                style={{
                  paddingHorizontal: 11,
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
                  {locked ? " · Pro" : ""}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Modal visible={preview !== null} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(0,0,0,0.6)" }}>
          {preview ? (
            <View style={{ gap: 12 }}>
              <ThemePreviewCard id={preview} variant={settings.themeVariant} name={themeDef(preview).name} />
              <Button title="Unlock with Pro" onPress={() => { setPreview(null); onUpgrade(); }} />
              <Pressable onPress={() => setPreview(null)} style={{ alignSelf: "center", padding: 8 }}>
                <Text style={{ color: "#F2F2F4", fontSize: 12 }}>Not now</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

/** A small live sample of a theme, so a free user can preview it. */
function ThemePreviewCard({ id, variant, name }: { id: ThemeId; variant: ThemeVariant; name: string }) {
  const sample = buildTheme(id, variant);
  return (
    <View style={{ borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: sample.colors.border }}>
      <View style={{ backgroundColor: sample.colors.bg, padding: 16, gap: 10 }}>
        <Text style={{ color: sample.colors.muted, fontSize: 10, letterSpacing: 1.6, fontWeight: "800" }}>
          PREVIEW · {name.toUpperCase()}
        </Text>
        <Text style={{ color: sample.colors.text, fontSize: 40, fontWeight: "900", letterSpacing: -1 }}>
          07:00
        </Text>
        <View style={{ backgroundColor: sample.colors.surface, borderRadius: 14, padding: 12, gap: 4 }}>
          <Text style={{ color: sample.colors.text, fontSize: 13, fontWeight: "800" }}>Morning run</Text>
          <Text style={{ color: sample.colors.muted, fontSize: 10 }}>Weekdays · Math</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={{ flex: 1, backgroundColor: sample.colors.accent, borderRadius: 12, padding: 10 }}>
            <Text style={{ color: sample.colors.accentText, fontSize: 11, fontWeight: "900", textAlign: "center" }}>
              Ring
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: sample.colors.surfaceAlt, borderRadius: 12, padding: 10 }}>
            <Text style={{ color: sample.colors.text, fontSize: 11, fontWeight: "800", textAlign: "center" }}>
              Snooze
            </Text>
          </View>
        </View>
      </View>
      <View style={{ backgroundColor: sample.colors.chrome, padding: 10 }}>
        <Text style={{ color: sample.colors.chromeMuted, fontSize: 9.5, textAlign: "center" }}>
          {variant === "mixed" ? "Mixed look: light cards, dark bar." : `${variant === "light" ? "Light" : "Dark"} look.`}
        </Text>
      </View>
    </View>
  );
}
function AccountDataPage({
  account,
  counts,
  settings,
  onSettings,
  onSignOut,
  onSignIn,
  onRename,
  onDeleteAccount,
  onReset,
}: {
  account: Account | null;
  counts: SettingsCounts;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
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

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>Alarm background</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button title="Default" compact variant={settings.alarmBackground === "default" ? "primary" : "soft"} onPress={() => onSettings({ alarmBackground: "default" })} />
          <Button title="Free: Sunrise" compact variant={settings.alarmBackground === "free:sunrise" ? "primary" : "soft"} onPress={() => onSettings({ alarmBackground: "free:sunrise" })} />
          <Button title="Free: Night" compact variant={settings.alarmBackground === "free:night" ? "primary" : "soft"} onPress={() => onSettings({ alarmBackground: "free:night" })} />
          <Button title="Free: Meadow" compact variant={settings.alarmBackground === "free:meadow" ? "primary" : "soft"} onPress={() => onSettings({ alarmBackground: "free:meadow" })} />
          {isPro(settings) ? (
            <>
              <Button title="Pro: Aurora" compact variant={settings.alarmBackground === "pro:aurora" ? "primary" : "soft"} onPress={() => onSettings({ alarmBackground: "pro:aurora" })} />
              <Button title="Pro: Ocean" compact variant={settings.alarmBackground === "pro:ocean" ? "primary" : "soft"} onPress={() => onSettings({ alarmBackground: "pro:ocean" })} />
            </>
          ) : (
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>Pro unlocks more backgrounds.</Text>
          )}
          <Button
            title="Choose photo"
            compact
            variant="soft"
            onPress={async () => {
              const result = await DocumentPicker.getDocumentAsync({ type: "image/*", copyToCacheDirectory: true });
              if (result.canceled) return;
              const uri = result.assets?.[0]?.uri;
              if (uri) onSettings({ alarmBackground: "photo", alarmBackgroundPhoto: uri });
            }}
          />
        </View>
      </Card>
      <Card style={{ gap: 8 }}>
        <ToggleLine
          icon="mail"
          title="Email updates"
          subtitle="Pro discounts and new mission alerts."
          value={settings.emailOptIn === true}
          onChange={(emailOptIn) => {
            onSettings({ emailOptIn, emailOptInAt: emailOptIn ? Date.now() : undefined });
            void (async () => {
              const { supabase } = await import("../lib/supabase");
              if (!supabase) return;
              await supabase.functions.invoke("email-consent", {
                body: { optIn: emailOptIn, at: Date.now() },
              });
            })();
          }}
        />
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
          icon="notifications"
          title="Vibration"
          subtitle="Buzzes the phone while an alarm rings."
          value={settings.haptics}
          onChange={(haptics) => onSettings({ haptics })}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Ionicons name="expand" size={18} color={theme.colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "800" }}>
              Full-screen alarm
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
              Always on. It opens over the lock screen and wakes the phone.
            </Text>
          </View>
          <Text style={{ color: theme.colors.success, fontSize: 11, fontWeight: "800" }}>Always</Text>
        </View>
        <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
          Android 14+ needs full-screen access. Allow it in Alarm & Wake-up {'>'} Reliability.
        </Text>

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
  notice,
  tick,
  onRefresh,
  onTestNativeAlarm,
  onTestRing,
}: {
  engine?: EngineStatus | null;
  notice?: string | null;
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

  const notificationOk = permission === "granted";
  const exactOk = engine?.exactAllowed === true;
  const fullOk = engine ? (engine.sdk >= 34 ? engine.fullScreenAllowed : true) : false;
  const batteryOk = engine?.batteryUnrestricted === true;
  const ready = [notificationOk, exactOk, fullOk, batteryOk].filter(Boolean).length;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "900" }}>
            {ready} of 4 ready
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>One fix each.</Text>
        </View>
        <Pressable onPress={onRefresh} hitSlop={8} testID="reliability-refresh">
          <Ionicons name="refresh" size={18} color={theme.colors.accent} />
        </Pressable>
      </View>

      <PermissionCard
        icon="🔔"
        title="Notifications"
        state={notificationOk ? "allowed" : permission === "denied" ? "not_allowed" : "unknown"}
        summary="Rings with the app closed."
        actionLabel={notificationOk ? "Manage" : busy ? "Asking…" : "Allow"}
        onAction={async () => {
          if (notificationOk) {
            await openNotificationSettings();
            return;
          }
          await ask();
        }}
      />

      <PermissionCard
        icon="⏰"
        title="Exact alarms"
        state={engine ? checkFromBoolean(exactOk) : "unknown"}
        summary="Rings on the exact minute."
        note={exactOk ? undefined : "Late rings are possible without this."}
        actionLabel={exactOk ? "Manage" : "Allow"}
        onAction={async () => {
          const opened = await openExactAlarmSettings();
          if (!opened) await openAppSettings();
          onRefresh?.();
        }}
      />

      <PermissionCard
        icon="🖥️"
        title="Full-screen alarm"
        state={engine ? (engine.sdk >= 34 ? checkFromBoolean(fullOk) : "allowed") : "unknown"}
        summary="Shows over the lock screen."
        note={engine && engine.sdk < 34 ? "Not needed on this Android version." : undefined}
        actionLabel={fullOk ? "Manage" : "Allow"}
        onAction={async () => {
          const opened = await openFullScreenSettings();
          if (!opened) await openAppSettings();
          onRefresh?.();
        }}
      />

      <PermissionCard
        icon="🔋"
        title="Battery"
        state={engine ? checkFromBoolean(batteryOk) : "unknown"}
        summary="No delay in deep sleep."
        actionLabel={batteryOk ? "Manage" : "Allow"}
        onAction={async () => {
          await openBatteryRequest();
          onRefresh?.();
        }}
        secondaryLabel="App info"
        onSecondary={() => void openAppSettings()}
      />

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800" }}>
          Phone brand autostart
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10.5 }} numberOfLines={2}>
          {autostartHelp(engine?.manufacturer)}
        </Text>
        <Button
          title="Open autostart settings"
          compact
          variant="soft"
          testID="reliability-autostart"
          onPress={async () => {
            await openAutostartSettings();
            onRefresh?.();
          }}
        />
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800" }}>
          Last ring attempts
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
          Real evidence from the Android service. If full-screen says no, allow full-screen access above.
        </Text>
        {engine?.ringLog && engine.ringLog.length > 0 ? (
          engine.ringLog.slice(0, 4).map((entry, index) => (
            <Text key={`${entry.at}-${index}`} style={{ color: theme.colors.textSoft, fontSize: 10, lineHeight: 15 }}>
              {new Date(entry.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{" "}
              {entry.kind} · full-screen {entry.fullScreenAllowed ? "yes" : "no"} · activity{" "}
              {entry.activityStarted ? "opened" : "blocked"} · service{entry.serviceStartBlocked ? " blocked" : " started"}
            </Text>
          ))
        ) : (
          <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>No ring yet.</Text>
        )}
      </Card>

      <Card style={{ gap: 8 }}>
        <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "800" }}>
          Real test
        </Text>
        <Button
          title="Ring in 30 seconds"
          compact
          testID="reliability-test"
          onPress={onTestNativeAlarm ?? onTestRing}
        />
        <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14 }}>
          Lock the phone first. Force stop and power off stop every alarm.
        </Text>
        {notice ? <Text style={{ color: theme.colors.accent, fontSize: 10.5 }}>{notice}</Text> : null}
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
        <TrackRow tracks={FOCUS_TRACKS} value={settings.focusMusic} onPick={(focusMusic) => onSettings({ focusMusic })} />
        <Divider />
        <Label>Sleep soundscape</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Plays on the sleep screen.
        </Text>
        <TrackRow tracks={SLEEP_TRACKS} value={settings.sleepTrack} onPick={(sleepTrack) => onSettings({ sleepTrack })} />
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

function TrackRow({ tracks, value, onPick }: { tracks: SoundId[]; value: SoundId; onPick: (id: SoundId) => void }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {tracks.map((id) => {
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
              label={level === 1 ? "Easy" : level === 2 ? "Medium" : "Hard"}
              selected={settings.defaultDifficulty === level}
              onPress={() => onSettings({ defaultDifficulty: level })}
            />
          ))}
        </View>
        <Divider />
        <ToggleLine
          icon="shuffle"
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
        <LinkRow icon="help-circle" title="Help" subtitle="Answers and the support inbox" testID="settings-help" onPress={onHelp} />
        <Divider />
        <LinkRow icon="information-circle" title="About" subtitle="Our story and a review inbox" testID="settings-about" onPress={onAbout} />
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

/** Each settings group keeps one colour, so the list reads without labels. */
const ICON_TONE: Record<string, string> = {
  person: "#5B4BF5",
  sparkles: "#C2418A",
  gift: "#D9603B",
  "musical-notes": "#0E8C9B",
  time: "#B84A17",
  "volume-high": "#7A3FC4",
  flag: "#C2418A",
  "shield-checkmark": "#14795F",
  notifications: "#2F6BD6",
  "color-palette": "#8A4FD3",
  settings: "#5F6474",
  chatbubbles: "#0E8C9B",
  "help-circle": "#2F6BD6",
  "document-text": "#5F6474",
  "lock-closed": "#14795F",
  refresh: "#B84A17",
  options: "#C2418A",
  "information-circle": "#2F6BD6",
  wrap: "#D9603B",
};

/**
 * The settings grid. Every row uses the same three columns: a 40-wide icon box
 * under the account avatar, one title with one short definition line, and a
 * chevron or switch on the right. Nothing sits on the card edge.
 */
const ROW_PAD = 16;
const ICON_BOX = 40;
const ROW_GAP = 12;

function RowChevron() {
  const theme = useTheme();
  return (
    <View style={{ width: 16, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: theme.colors.muted, fontSize: 16, lineHeight: 18 }}>›</Text>
    </View>
  );
}

function IconBox({ tone, children }: { tone: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: ICON_BOX,
        height: ICON_BOX,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: theme.colors.isDark ? `${tone}33` : `${tone}1F`,
      }}
    >
      {children}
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
  const tone = ICON_TONE[icon] ?? theme.colors.accent;
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: ROW_GAP,
        paddingVertical: 11,
        paddingHorizontal: ROW_PAD,
      }}
    >
      <IconBox tone={tone}>
        <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={20} color={tone} />
      </IconBox>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>{title}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <RowChevron />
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
  icon,
  title,
  subtitle,
  value,
  onChange,
  testID,
}: {
  icon?: string;
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}) {
  const theme = useTheme();
  const tone = icon ? ICON_TONE[icon] ?? theme.colors.accent : theme.colors.accent;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: ROW_GAP }}>
      {icon ? (
        <IconBox tone={tone}>
          <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={20} color={tone} />
        </IconBox>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 14 }}>{title}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 15 }}>{subtitle}</Text>
      </View>
      <Switch
        testID={testID}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
        thumbColor={value ? theme.colors.accentText : theme.colors.muted}
      />
    </View>
  );
}
