import { useEffect, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Button, Card, Divider, Label } from "../components/ui";
import {
  alarmStreamVolume,
  setAlarmStreamVolume,
  type EngineStatus,
  type SettingsTarget,
} from "../lib/alarmEngine";
import { channelReport } from "../lib/notifications";
import { permissionText } from "../lib/permissionText";
import { checkText, checkTone, type CheckState } from "../lib/reliability";
import {
  askNotificationPermission,
  notificationPermission,
  openAppSettings,
  type PermissionState,
} from "../lib/reliability";
import { alarmTime, pad } from "../lib/time";
import { SOUNDS } from "../lib/sounds";
import { useTheme } from "../theme";
import type { Settings, SoundId } from "../types";

/** A small status line: a dot, a name and a word. */
export function StatusRow({
  label,
  on,
  note,
}: {
  label: string;
  on?: boolean;
  note?: string;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor:
              on === true ? theme.colors.success : on === false ? theme.colors.danger : theme.colors.muted,
          }}
        />
        <Text style={{ color: theme.colors.text, fontSize: 12, flex: 1 }}>{label}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
          {on === true ? "on" : on === false ? "needs action" : "unknown"}
        </Text>
      </View>
      {note ? (
        <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14, marginLeft: 16 }}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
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

function Toggle({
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

/** Notification preferences and the real channel state. */
export function NotificationsPage({
  settings,
  onSettings,
  notice,
  onTest,
  onOpen,
  engine,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  notice?: string | null;
  onTest: () => void;
  onOpen?: (kind: SettingsTarget) => void;
  engine?: EngineStatus | null;
}) {
  const theme = useTheme();
  const [permission, setPermission] = useState<PermissionState>("unknown");
  const [channels, setChannels] = useState<{ id: string; name: string; blocked: boolean }[]>([]);

  useEffect(() => {
    notificationPermission().then(setPermission).catch(() => undefined);
    channelReport().then(setChannels).catch(() => undefined);
  }, []);

  const tones = SOUNDS.filter((sound) => ["siren", "beeps", "chime", "dawn"].includes(sound.id));

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 8 }}>
        <Label>Notification permission</Label>
        <Text style={{ color: theme.colors.text, fontSize: 13 }}>
          {permissionText(permission)}
        </Text>
        <StatusRow
          label="Alarm can ring from a closed app"
          on={engine ? engine.notificationsAllowed : undefined}
        />
        <StatusRow
          label="Full-screen alarm access"
          on={engine ? engine.fullScreenAllowed : undefined}
        />
        <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
          The ringing alarm is shown as a notification, and the sound comes from the alarm service,
          not from this notice. The reminders below have their own channels, which you can also
          manage in Android settings.
        </Text>
        <Button
          title="Allow notifications"
          compact
          onPress={async () => setPermission(await askNotificationPermission())}
        />
        <Button
          title="Open notification settings"
          variant="soft"
          compact
          onPress={() => (onOpen ? onOpen("notifications") : void openAppSettings())}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Reminders</Label>
        <Toggle
          title="Upcoming alarm"
          subtitle="One notice 30 minutes before your next alarm."
          value={settings.notifyUpcoming}
          onChange={(notifyUpcoming) => onSettings({ notifyUpcoming })}
        />
        <Divider />
        <Toggle
          title="Bedtime"
          subtitle="A quiet nudge at the same time each night."
          value={settings.notifyBedtime}
          onChange={(notifyBedtime) => onSettings({ notifyBedtime })}
        />
        {settings.notifyBedtime ? (
          <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
            {[
              [21, 30],
              [22, 0],
              [22, 30],
              [23, 0],
            ].map(([hour, minute]) => (
              <Chip
                key={`${hour}:${minute}`}
                label={`${pad(hour)}:${pad(minute)}`}
                selected={settings.bedtimeHour === hour && settings.bedtimeMinute === minute}
                onPress={() => onSettings({ bedtimeHour: hour, bedtimeMinute: minute })}
              />
            ))}
          </View>
        ) : null}
        <Divider />
        <Toggle
          title="Focus timer"
          subtitle="A silent notice while a focus block runs, and one when it ends."
          value={settings.notifyFocus}
          onChange={(notifyFocus) => onSettings({ notifyFocus })}
        />
        <Divider />
        <Toggle
          title="School timetable"
          subtitle="A reminder before each class on your timetable."
          value={settings.notifyTimetable}
          onChange={(notifyTimetable) => onSettings({ notifyTimetable })}
        />
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Reminder sound</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
          This changes reminder notices only. It never changes your alarm sound. Android keeps the
          sound of a channel once it is created, so some phones need a reinstall after a change.
        </Text>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {tones.map((tone) => (
            <Chip
              key={tone.id}
              label={tone.name}
              selected={settings.notifyTone === tone.id}
              onPress={() => onSettings({ notifyTone: tone.id })}
            />
          ))}
        </View>
        <Divider />
        <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "700" }}>
          Reminder channels
        </Text>
        {channels.length === 0 ? (
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
            Channel state is available on the phone build.
          </Text>
        ) : (
          channels.map((channel) => (
            <View key={channel.id} style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: theme.colors.textSoft, fontSize: 11, flex: 1 }}>
                {channel.name}
              </Text>
              <Text
                style={{
                  color: channel.blocked ? theme.colors.danger : theme.colors.success,
                  fontSize: 11,
                  fontWeight: "700",
                }}
              >
                {channel.blocked ? "off" : "on"}
              </Text>
            </View>
          ))
        )}
        <Divider />
        <Button title="Send test reminder (10 s)" variant="soft" compact onPress={onTest} />
        {notice ? <Text style={{ color: theme.colors.accent, fontSize: 11 }}>{notice}</Text> : null}
      </Card>
    </View>
  );
}

/** Extreme Wake Mode: the in-app volume ramp and the phone volume choice. */
export function ExtremePage({
  settings,
  onSettings,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
}) {
  const theme = useTheme();
  const [volume, setVolume] = useState<{ current: number; max: number } | null>(null);
  const [volumeNote, setVolumeNote] = useState<string | null>(null);

  useEffect(() => {
    alarmStreamVolume().then(setVolume).catch(() => undefined);
  }, []);

  const percent = (value: number) => `${Math.round(value * 100)}%`;

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <Toggle
          title="Extreme Wake Mode"
          subtitle="Start quiet and become louder over the first minute. This is the strongest wake-up."
          value={settings.extremeWake}
          onChange={(extremeWake) => onSettings({ extremeWake })}
        />
        <Text style={{ color: theme.colors.textSoft, fontSize: 12, fontWeight: "700" }}>
          {percent(settings.wakeStartVolume)} → {percent(settings.wakeMaxVolume)} ·{" "}
          {settings.wakeRampSeconds} seconds
        </Text>
      </Card>

      <Card style={{ gap: 10 }}>
        <Label>Starting level</Label>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {[0.05, 0.18, 0.35, 0.6].map((value) => (
            <Chip
              key={value}
              label={percent(value)}
              selected={Math.abs(settings.wakeStartVolume - value) < 0.01}
              onPress={() => onSettings({ wakeStartVolume: value })}
            />
          ))}
        </View>
        <Divider />
        <Label>Escalation time</Label>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          {[15, 30, 45, 90, 180].map((value) => (
            <Chip
              key={value}
              label={`${value}s`}
              selected={settings.wakeRampSeconds === value}
              onPress={() => onSettings({ wakeRampSeconds: value })}
            />
          ))}
        </View>
        <Divider />
        <Label>Maximum app gain</Label>
        <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: -4 }}>
          100% is loudest. Lower is gentler.
        </Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {[0.7, 0.85, 1].map((value) => (
            <Chip
              key={value}
              label={percent(value)}
              selected={Math.abs(settings.wakeMaxVolume - value) < 0.01}
              onPress={() => onSettings({ wakeMaxVolume: value })}
            />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 10 }}>
        <Toggle
          title="Raise media volume while ringing"
          subtitle="Sets media volume to maximum, then puts it back."
          value={settings.boostSystemVolume}
          onChange={(boostSystemVolume) => onSettings({ boostSystemVolume })}
        />
        <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
          Off by default. This also changes music volume while it rings. The old value comes back
          when the alarm stops.
        </Text>
        {volume ? (
          <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
            Media volume now:{" "}
            {Math.round((volume.current / Math.max(1, volume.max)) * 100)}% of {volume.max} steps
          </Text>
        ) : (
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
            Media volume can be read on the phone build.
          </Text>
        )}
        <Button
          title="Set media volume to 100% now"
          variant="soft"
          compact
          onPress={async () => {
            const ok = await setAlarmStreamVolume(100);
            setVolume(await alarmStreamVolume());
            setVolumeNote(
              ok
                ? "Media volume is now at maximum."
                : "This phone did not allow the change. The in-app gain still works.",
            );
          }}
        />
        {volumeNote ? (
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>{volumeNote}</Text>
        ) : null}
      </Card>
    </View>
  );
}

/** Real alarm engine state, read from Android, with a real test path. */
export function DiagnosticsPage({
  engine,
  notice,
  onRefresh,
  onOpen,
  onTestNativeAlarm,
  onTestRing,
}: {
  engine?: EngineStatus | null;
  notice?: string | null;
  onRefresh?: () => void;
  onOpen?: (kind: SettingsTarget) => void;
  onTestNativeAlarm?: () => void;
  onTestRing: () => void;
}) {
  const theme = useTheme();
  const stamp = (ms?: number) => {
    if (!ms) return "none";
    const at = new Date(ms);
    return `${pad(at.getHours())}:${pad(at.getMinutes())} · ${at.toLocaleDateString()}`;
  };

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Label>Engine state</Label>
          <View style={{ flex: 1 }} />
          <Pressable onPress={onRefresh} hitSlop={8}>
            <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
              Refresh
            </Text>
          </Pressable>
        </View>
        <StatusRow label="Exact alarm access" on={engine?.exactAllowed} />
        <StatusRow label="Notifications" on={engine?.notificationsAllowed} />
        <StatusRow label="Full-screen alarm access" on={engine?.fullScreenAllowed} />
        <StatusRow label="Battery limits removed" on={engine?.batteryUnrestricted} />
        <StatusRow
          label="Reboot recovery"
          on={engine ? true : undefined}
          note="Alarms are saved on the phone and restored after a restart."
        />
        <StatusRow
          label="Registered with Android"
          on={engine ? engine.registered.length > 0 : undefined}
        />
        <Divider />
        <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
          Next alarm: {engine && engine.nextTriggerAt > 0 ? stamp(engine.nextTriggerAt) : "none scheduled"}
        </Text>
        <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
          Last successful schedule: {engine ? stamp(engine.lastScheduledAt) : "unknown"}
        </Text>
        <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
          Alarms in Android: {engine ? engine.registered.length : 0}
        </Text>
        {engine?.ringing ? (
          <Text style={{ color: theme.colors.accent, fontSize: 11 }}>
            Ringing now: {alarmTime({ hour: engine.ringing.hour, minute: engine.ringing.minute } as never)}
            {engine.ringing.label ? ` · ${engine.ringing.label}` : ""}
          </Text>
        ) : null}
        {engine?.lastError ? (
          <Text style={{ color: theme.colors.danger, fontSize: 11, lineHeight: 16 }}>
            Last error: {engine.lastError}
          </Text>
        ) : (
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
            No scheduling error is recorded.
          </Text>
        )}
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Open a system screen</Label>
        {onOpen ? (
          <>
            <Button title="Exact alarm access" variant="soft" compact onPress={() => onOpen("exact")} />
            <Button
              title="Full-screen alarm access"
              variant="soft"
              compact
              onPress={() => onOpen("fullscreen")}
            />
            <Button
              title="Battery optimisation"
              variant="soft"
              compact
              onPress={() => onOpen("batteryList")}
            />
            <Button
              title="Notifications"
              variant="soft"
              compact
              onPress={() => onOpen("notifications")}
            />
          </>
        ) : (
          <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
            System screens open on the phone build.
          </Text>
        )}
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Test the real path</Label>
        <Button
          title="Real Android alarm (30 s)"
          compact
          onPress={onTestNativeAlarm ?? onTestRing}
        />
        <Button title="Ring screen inside the app" variant="soft" compact onPress={onTestRing} />
        {notice ? <Text style={{ color: theme.colors.accent, fontSize: 11 }}>{notice}</Text> : null}
        <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 15 }}>
          The real test goes through AlarmManager, the alarm receiver and the ring service. Lock the
          screen or remove the app from Recents after you start it.
        </Text>
      </Card>

      <Card style={{ gap: 6 }}>
        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
          What Android does not allow
        </Text>
        <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
          A force-stop in Android settings puts the app in a stopped state. Android cancels its
          alarms and blocks a restart until you open the app again. ReWakey restores every alarm
          when you open it. No app can stop a power-off or an uninstall, and ReWakey does not
          claim to.
        </Text>
      </Card>
    </View>
  );
}

/**
 * One permission, in a compact card: icon, name, real state and one action.
 * The state is never hardcoded, so a blocked permission always looks blocked.
 */
export function PermissionCard({
  icon,
  title,
  state,
  summary,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  note,
}: {
  icon: string;
  title: string;
  state: CheckState;
  summary: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  note?: string;
}) {
  const theme = useTheme();
  const tone = checkTone(state);
  const colour =
    tone === "success" ? theme.colors.success : tone === "danger" ? theme.colors.danger : theme.colors.muted;

  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: tone === "danger" ? theme.colors.danger + "55" : theme.colors.border,
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.surfaceAlt,
          }}
        >
          <Text style={{ fontSize: 17 }}>{icon}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>{title}</Text>
          <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 15, marginTop: 1 }}>
            {summary}
          </Text>
        </View>
        <View
          style={{
            paddingHorizontal: 9,
            paddingVertical: 4,
            borderRadius: 999,
            backgroundColor: colour + "22",
            maxWidth: 96,
          }}
        >
          <Text style={{ color: colour, fontSize: 9.5, fontWeight: "800", textAlign: "center" }}>
            {checkText(state)}
          </Text>
        </View>
      </View>
      {note ? (
        <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>{note}</Text>
      ) : null}
      {onAction || onSecondary ? (
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          {onAction ? (
            <Button
              title={actionLabel ?? "Open settings"}
              compact
              variant={tone === "success" ? "soft" : "primary"}
              onPress={onAction}
            />
          ) : null}
          {onSecondary ? (
            <Button
              title={secondaryLabel ?? "App info"}
              compact
              variant="ghost"
              onPress={onSecondary}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export type { SoundId };
