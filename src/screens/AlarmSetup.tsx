import { useEffect, useState } from "react";
import { ActivityIndicator, AppState, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { BrandMark } from "../components/BrandMark";
import { FadeIn, Label } from "../components/ui";
import {
  askNotificationPermission,
  checkText,
  checkTone,
  notificationPermission,
  openAppSettings,
  openBatteryRequest,
  openExactAlarmSettings,
  openFullScreenSettings,
  type CheckState,
} from "../lib/reliability";
import { HAS_NATIVE_ENGINE, engineStatus, type EngineStatus } from "../lib/alarmEngine";
import { useTheme } from "../theme";
import type { Settings } from "../types";

/**
 * Four compact permission cards. Each card shows the real Android state, a
 * short title and only the action that the state needs. Long text is behind
 * the small info button.
 */
export function AlarmSetup({
  settings,
  onSettings,
  onDone,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onDone: () => void;
}) {
  const theme = useTheme();
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const refresh = async () => {
    setBusy(true);
    setStatus(await engineStatus());
    setBusy(false);
  };

  useEffect(() => {
    void refresh();
  }, []);

  // Coming back from an Android settings page reads the state again.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => sub.remove();
  }, []);

  const notifications: CheckState = status
    ? status.notificationsAllowed
      ? "allowed"
      : "not_allowed"
    : "unknown";
  const exact: CheckState = status ? (status.exactAllowed ? "allowed" : "not_allowed") : "unknown";
  const full: CheckState = status
    ? status.sdk >= 34
      ? status.fullScreenAllowed
        ? "allowed"
        : "not_allowed"
      : "unavailable"
    : "unknown";
  const battery: CheckState = status
    ? status.batteryUnrestricted
      ? "allowed"
      : "not_allowed"
    : "unknown";

  const states = [notifications, exact, full, battery];
  const ready = states.filter((state) => state === "allowed").length;
  const percent = Math.round((ready / states.length) * 100);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40, gap: 10 }}>
          <FadeIn>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <BrandMark size={30} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900" }}>
                  Four quick checks
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                  Step 1 of 2 · Permissions
                </Text>
              </View>
            </View>
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 17 }}>
              Each one keeps your alarm on time. You can change them later.
            </Text>
            
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 12 }}>
              <View
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: theme.colors.surfaceAlt,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    width: `${percent}%`,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: ready === 4 ? theme.colors.success : theme.colors.accent,
                  }}
                />
              </View>
              <Text style={{ color: theme.colors.muted, fontSize: 11, fontWeight: "700" }}>
                {ready} of 4
              </Text>
            </View>
          </FadeIn>

          {!HAS_NATIVE_ENGINE ? (null) : null}

          {busy && !status ? (
            <ActivityIndicator color={theme.colors.accent} style={{ marginTop: 20 }} />
          ) : null}

          <FadeIn delay={30}>
            <PermissionRow
              icon="notifications-outline"
              title="Notifications"
              state={notifications}
              action={notifications === "allowed" ? "Manage" : "Allow"}
              onAction={async () => {
                if (notifications === "allowed") {
                  const { openNotificationSettings } = await import("../lib/reliability");
                  await openNotificationSettings();
                } else {
                  await askNotificationPermission();
                }
                await refresh();
              }}
              detail="Shows the ringing alarm when the app is closed."
              open={open === "notifications"}
              onToggle={() => setOpen(open === "notifications" ? null : "notifications")}
            />
          </FadeIn>

          <FadeIn delay={60}>
            <PermissionRow
              icon="alarm-outline"
              title="Alarms"
              state={exact}
              action={exact === "allowed" ? "Manage" : "Enable"}
              onAction={async () => {
                const opened = await openExactAlarmSettings();
                if (!opened) await openAppSettings();
                await refresh();
              }}
              detail="Rings on the exact minute, even in Doze."
              open={open === "exact"}
              onToggle={() => setOpen(open === "exact" ? null : "exact")}
            />
          </FadeIn>

          <FadeIn delay={90}>
            <PermissionRow
              icon="phone-portrait-outline"
              title="Full-screen"
              state={full}
              action={full === "unavailable" ? "Manage" : full === "allowed" ? "Manage" : "Enable"}
              onAction={async () => {
                const opened = await openFullScreenSettings();
                if (!opened) await openAppSettings();
                await refresh();
              }}
              detail={
                full === "unavailable"
                  ? "No separate permission on this Android version."
                  : "Android 14+ needs this for the lock screen."
              }
              open={open === "full"}
              onToggle={() => setOpen(open === "full" ? null : "full")}
            />
          </FadeIn>

          <FadeIn delay={120}>
            <PermissionRow
              icon="battery-half-outline"
              title="Battery"
              state={battery}
              action={battery === "allowed" ? "Manage" : "Fix"}
              onAction={async () => {
                await openBatteryRequest();
                await refresh();
              }}
              detail="Stops Android from delaying alarms. Samsung: allow Background."
              open={open === "battery"}
              onToggle={() => setOpen(open === "battery" ? null : "battery")}
            />
          </FadeIn>

          <Pressable
            onPress={refresh}
            hitSlop={8}
            style={{ alignSelf: "center", paddingVertical: 10 }}
          >
            <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "800" }}>
              {busy ? "Checking…" : "Check again"}
            </Text>
          </Pressable>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              backgroundColor: theme.colors.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: theme.colors.border,
              padding: 13,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "800" }}>
                Full-screen alarm
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
                Covers the lock screen and wakes the phone.
              </Text>
            </View>
            <Switch
              value={settings.ringFullScreen}
              onValueChange={(ringFullScreen) => onSettings({ ringFullScreen })}
              trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
              thumbColor={settings.ringFullScreen ? theme.colors.accentText : theme.colors.muted}
            />
          </View>

          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: theme.colors.border,
              padding: 13,
              gap: 8,
            }}
          >
            <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
              Stay on time
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
              Alarm alerts, wake streaks and occasional Pro offers.
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable
                onPress={async () => {
                  await askNotificationPermission();
                  await refresh();
                }}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 12,
                  alignItems: "center",
                  backgroundColor: theme.colors.accent,
                }}
              >
                <Text style={{ color: theme.colors.accentText, fontWeight: "800", fontSize: 12 }}>Allow</Text>
              </Pressable>
              <Pressable
                onPress={() => undefined}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 12,
                  alignItems: "center",
                  borderWidth: 1,
                  borderColor: theme.colors.border,
                }}
              >
                <Text style={{ color: theme.colors.textSoft, fontWeight: "700", fontSize: 12 }}>Not now</Text>
              </Pressable>
            </View>
          </View>

          <Pressable
            testID="setup-continue"
            onPress={() => {
              onSettings({ setupDone: true });
              onDone();
            }}
            style={({ pressed }) => ({
              marginTop: 6,
              paddingVertical: 15,
              borderRadius: 999,
              alignItems: "center",
              backgroundColor: theme.colors.accent,
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ color: theme.colors.accentText, fontWeight: "900", fontSize: 15 }}>
              Continue
            </Text>
          </Pressable>
          <Pressable onPress={onDone} style={{ alignSelf: "center", padding: 8 }}>
            <Text style={{ color: theme.colors.muted, fontSize: 12 }}>Skip for now</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/** One compact permission card: icon, title, real badge, one action. */
function PermissionRow({
  icon,
  title,
  state,
  action,
  onAction,
  detail,
  open,
  onToggle,
}: {
  icon: string;
  title: string;
  state: CheckState;
  action: string;
  onAction: () => void;
  detail: string;
  open: boolean;
  onToggle: () => void;
}) {
  const theme = useTheme();
  const tone = checkTone(state);
  const colour =
    tone === "success"
      ? theme.colors.success
      : tone === "danger"
        ? theme.colors.danger
        : theme.colors.muted;
  const good = state === "allowed";

  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 12,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 11,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.surfaceAlt,
          }}
        >
          <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={17} color={theme.colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "800" }}>
            {title}
          </Text>
          <View
            style={{
              alignSelf: "flex-start",
              marginTop: 3,
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: colour + "22",
            }}
          >
            <Text style={{ color: colour, fontSize: 9.5, fontWeight: "800" }}>
              {checkText(state)}
            </Text>
          </View>
        </View>
        {good ? (
          <Pressable
            onPress={onAction}
            hitSlop={8}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Text style={{ color: theme.colors.textSoft, fontSize: 11, fontWeight: "700" }}>
              Manage
            </Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={onAction}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: theme.colors.accent,
            }}
          >
            <Text style={{ color: theme.colors.accentText, fontSize: 11, fontWeight: "900" }}>
              {action}
            </Text>
          </Pressable>
        )}
        <Pressable onPress={onToggle} hitSlop={8}>
          <Text style={{ color: theme.colors.muted, fontSize: 13 }}>ⓘ</Text>
        </Pressable>
      </View>
      {open ? (
        <View style={{ paddingTop: 2 }}>
          <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
            {detail}
          </Text>
          {state === "not_allowed" || state === "attention" ? (
            <Pressable onPress={onAction} style={{ marginTop: 8 }}>
              <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
                Open the Android page for this
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
