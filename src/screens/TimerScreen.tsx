import { useState } from "react";
import { Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { Button, Card, Chip, FadeIn, Label, ScreenHeader } from "../components/ui";
import { WheelColumn } from "../components/Wheel";
import { TIMER_METHODS, timerMethod } from "../lib/timerMethods";
import { TIMER_THEMES, timerTheme } from "../lib/timerThemes";
import { soundsByCategory, soundLocked, soundName, type SoundCategory } from "../lib/sounds";
import { pad } from "../lib/time";
import { useTheme, type Theme } from "../theme";
import { clampMinutes } from "../lib/pomodoro";
import type { Settings, SoundId, TimerMethodId, TimerState, TimerThemeId } from "../types";

const PRESETS = [5, 10, 15, 25, 45, 60];
/** Calm tracks sit under the timer, in the same card as the looks. */
const MUSIC_CATEGORIES: SoundCategory[] = ["Lo-fi", "Gentle", "Nature", "Study"];

/** The length as HH:MM. The timer has no seconds to pick any more. */
function lengthLabel(hours: number, minutes: number): string {
  if (hours > 0) return `${hours}:${pad(minutes)}`;
  return `${pad(minutes)}:00`;
}

export function TimerScreen({
  timer,
  pro,
  settings,
  onSettings,
  onStart,
  onTheme,
  onUpgrade,
  musicId,
  musicOn,
  onMusic,
  onToggleMusic,
}: {
  timer: TimerState;
  pro: boolean;
  settings: Settings;
  onSettings: (update: Partial<Settings>) => void;
  onStart: (seconds: number, method: TimerMethodId) => void;
  onTheme: (theme: TimerThemeId) => void;
  onUpgrade: () => void;
  musicId: SoundId;
  musicOn: boolean;
  onMusic: (id: SoundId) => void;
  onToggleMusic: () => void;
}) {
  const theme = useTheme();
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(25);
  const [typing, setTyping] = useState(false);
  const [hourText, setHourText] = useState("00");
  const [minuteText, setMinuteText] = useState("25");
  const [methodId, setMethodId] = useState<TimerMethodId>("classic");
  const [methodsOpen, setMethodsOpen] = useState(false);
  const [styleTab, setStyleTab] = useState<"look" | "music">("look");
  const [musicCategory, setMusicCategory] = useState<SoundCategory>("Lo-fi");
  const [pomodoroOpen, setPomodoroOpen] = useState(false);

  const method = timerMethod(methodId);
  const activeTheme = timerTheme(timer.theme);
  const total = hours * 3600 + minutes * 60;

  const pickMethod = (id: TimerMethodId) => {
    const next = timerMethod(id);
    if (next.pro && !pro) {
      onUpgrade();
      return;
    }
    setMethodId(id);
    const focusMinutes = id === "pomodoro" ? settings.pomodoroFocusMin : next.focus;
    if (focusMinutes > 0) {
      const h = Math.floor(focusMinutes / 60);
      const m = focusMinutes % 60;
      setHours(h);
      setMinutes(m);
      setHourText(pad(h));
      setMinuteText(pad(m));
    }
  };

  const setPreset = (value: number) => {
    setHours(0);
    setMinutes(value);
    setHourText("00");
    setMinuteText(pad(value));
  };

  const commit = (text: string, max: number, apply: (value: number) => void) => {
    const clean = text.replace(/[^0-9]/g, "").slice(0, 3);
    const value = Number(clean);
    if (clean.length === 0 || value > max) return;
    apply(value);
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 12 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <FadeIn>
        <ScreenHeader title="Timer" subtitle="Focus blocks that end with a mission." />
      </FadeIn>

      <FadeIn delay={40}>
        <Card style={{ gap: 12 }}>
          <Pressable onPress={() => setTyping((value) => !value)} style={{ alignItems: "center" }}>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: 58,
                fontWeight: "800",
                letterSpacing: -2.5,
                fontVariant: ["tabular-nums"],
              }}
            >
              {lengthLabel(hours, minutes)}
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.5, fontWeight: "700" }}>
              {typing ? "TAP TO USE THE WHEELS" : "TAP THE TIME TO TYPE IT"}
            </Text>
          </Pressable>

          {typing ? (
            <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
              <TextInput
                value={hourText}
                onChangeText={(text) => {
                  setHourText(text.replace(/[^0-9]/g, "").slice(0, 2));
                  commit(text, 12, setHours);
                }}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                autoFocus
                style={fieldStyle(theme)}
              />
              <Text style={{ color: theme.colors.muted, fontWeight: "800", fontSize: 20 }}>:</Text>
              <TextInput
                value={minuteText}
                onChangeText={(text) => {
                  setMinuteText(text.replace(/[^0-9]/g, "").slice(0, 2));
                  commit(text, 59, setMinutes);
                }}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                style={fieldStyle(theme)}
              />
            </View>
          ) : (
            <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center" }}>
              <WheelColumn values={range(13)} value={hours} onChange={setHours} width={56} label="HOUR" big />
              <Text style={{ color: theme.colors.muted, fontSize: 20, fontWeight: "800", marginBottom: 14 }}>
                :
              </Text>
              <WheelColumn values={range(60)} value={minutes} onChange={setMinutes} width={56} label="MIN" big />
            </View>
          )}

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
            {PRESETS.map((preset) => (
              <Chip
                key={preset}
                label={`${preset}m`}
                selected={hours === 0 && minutes === preset}
                onPress={() => {
                  pickMethod("classic");
                  setPreset(preset);
                }}
              />
            ))}
          </View>

          <Button
            title={
              total === 0
                ? "Pick a length"
                : `Start ${lengthLabel(hours, minutes)} · ${method.name}`
            }
            onPress={() => onStart(total, methodId)}
            disabled={total === 0}
          />
        </Card>
      </FadeIn>

      {/* Look and music share one card, so both sit right under the timer. */}
      <FadeIn delay={90}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <StyleTab
              label="Timer look"
              hint={activeTheme.name}
              active={styleTab === "look"}
              accent={activeTheme.accent}
              onPress={() => setStyleTab("look")}
            />
            <StyleTab
              label="Music"
              hint={musicOn ? "With timer" : "Off"}
              active={styleTab === "music"}
              accent={theme.colors.accentAlt}
              onPress={() => setStyleTab("music")}
            />
          </View>

          {styleTab === "look" ? (
            <View style={{ gap: 6 }}>
              {TIMER_THEMES.map((item) => {
                const selected = timer.theme === item.id;
                const locked = item.pro && !pro;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => (locked ? onUpgrade() : onTheme(item.id))}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      paddingVertical: 8,
                      paddingHorizontal: 10,
                      borderRadius: 12,
                      backgroundColor: selected ? theme.colors.accentSoft : "transparent",
                      borderWidth: 1,
                      borderColor: selected ? theme.colors.accent : theme.colors.border,
                    }}
                  >
                    <View
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: 8,
                        backgroundColor: item.gradient[0],
                        borderWidth: 1,
                        borderColor: item.track,
                      }}
                    />
                    <Text style={{ flex: 1, color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
                      {item.name}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 10, fontWeight: "700" }}>
                      {locked ? "🔒 PRO" : selected ? "ON" : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Pressable
                  onPress={onToggleMusic}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 14,
                    paddingVertical: 9,
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: musicOn ? theme.colors.accent : theme.colors.border,
                    backgroundColor: musicOn ? theme.colors.accentSoft : "transparent",
                  }}
                >
                  <Text style={{ fontSize: 12 }}>{musicOn ? "⏸" : "▶"}</Text>
                  <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                    {musicOn ? "Music on with timer" : "Music off with timer"}
                  </Text>
                </Pressable>
                <Text style={{ color: theme.colors.muted, fontSize: 11, flex: 1 }}>
                  {soundName(musicId)}
                </Text>
              </View>

              <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
                Music plays only while the timer runs. It stops on pause and at the end.
              </Text>

              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {MUSIC_CATEGORIES.map((name) => (
                  <Chip
                    key={name}
                    label={name}
                    selected={musicCategory === name}
                    onPress={() => setMusicCategory(name)}
                  />
                ))}
              </View>

              <View style={{ gap: 6 }}>
                {soundsByCategory(musicCategory).map((track) => {
                  const selected = musicId === track.id;
                  const locked = soundLocked(track.id, pro);
                  return (
                    <Pressable
                      key={track.id}
                      onPress={() => (locked ? onUpgrade() : onMusic(track.id))}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 9,
                        paddingVertical: 9,
                        paddingHorizontal: 11,
                        borderRadius: 12,
                        backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                        opacity: locked ? 0.65 : 1,
                      }}
                    >
                      <Text style={{ fontSize: 12 }}>{selected ? "✓" : "♪"}</Text>
                      <Text
                        style={{
                          flex: 1,
                          color: selected ? theme.colors.accent : theme.colors.text,
                          fontSize: 13,
                          fontWeight: "700",
                        }}
                      >
                        {track.name}
                      </Text>
                      <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                        {locked ? "🔒 PRO" : track.hint}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
        </Card>
      </FadeIn>

      <FadeIn delay={120}>
        <Card style={{ gap: 8 }}>
          <Pressable
            onPress={() => setPomodoroOpen((value) => !value)}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
          >
            <Label>Pomodoro cycle</Label>
            <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
              {settings.pomodoroFocusMin}/{settings.pomodoroShortBreakMin} · {settings.pomodoroLongBreakAfter} rounds{" "}
              {pomodoroOpen ? "▴" : "▾"}
            </Text>
          </Pressable>

          {pomodoroOpen ? (
            <>
              <Stepper
                label="Focus"
                hint="One work block"
                value={settings.pomodoroFocusMin}
                min={1}
                max={180}
                suffix="min"
                onChange={(value) => onSettings({ pomodoroFocusMin: clampMinutes(value, 1, 180) })}
              />
              <Stepper
                label="Short break"
                hint="After each block"
                value={settings.pomodoroShortBreakMin}
                min={1}
                max={60}
                suffix="min"
                onChange={(value) => onSettings({ pomodoroShortBreakMin: clampMinutes(value, 1, 60) })}
              />
              <Stepper
                label="Long break"
                hint="After the last round"
                value={settings.pomodoroLongBreakMin}
                min={1}
                max={120}
                suffix="min"
                onChange={(value) => onSettings({ pomodoroLongBreakMin: clampMinutes(value, 1, 120) })}
              />
              <Stepper
                label="Rounds before a long break"
                hint="Standard is 4"
                value={settings.pomodoroLongBreakAfter}
                min={2}
                max={12}
                suffix="rounds"
                onChange={(value) => onSettings({ pomodoroLongBreakAfter: clampMinutes(value, 2, 12) })}
              />
              <Toggle
                label="Start breaks automatically"
                value={settings.pomodoroAutoStartBreaks}
                onChange={(value) => onSettings({ pomodoroAutoStartBreaks: value })}
              />
              <Toggle
                label="Start the next focus automatically"
                value={settings.pomodoroAutoStartFocus}
                onChange={(value) => onSettings({ pomodoroAutoStartFocus: value })}
              />
              <Toggle
                label="Chime and notice at a change"
                value={settings.pomodoroChime}
                onChange={(value) => onSettings({ pomodoroChime: value })}
              />
              <Toggle
                label="Vibrate at a change"
                value={settings.pomodoroVibrate}
                onChange={(value) => onSettings({ pomodoroVibrate: value })}
              />
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
                These lengths apply to the Pomodoro method. Break and End show on the running timer.
              </Text>
            </>
          ) : null}
        </Card>
      </FadeIn>

      <FadeIn delay={140}>
        <Card style={{ gap: 8 }}>
          <Pressable
            onPress={() => setMethodsOpen((value) => !value)}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
          >
            <Label>Focus method</Label>
            <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
              {method.emoji} {method.name} {methodsOpen ? "▴" : "▾"}
            </Text>
          </Pressable>

          {methodsOpen ? (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {TIMER_METHODS.map((item) => (
                  <Chip
                    key={item.id}
                    label={item.name}
                    selected={methodId === item.id}
                    locked={item.pro && !pro}
                    onPress={() => pickMethod(item.id)}
                  />
                ))}
              </View>
              <Text style={{ color: theme.colors.textSoft, fontSize: 11, lineHeight: 16 }}>
                {method.blurb}
                {method.rest > 0 ? ` ${method.rounds} rounds of ${method.focus}/${method.rest}.` : ""}
              </Text>
            </>
          ) : (
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              {method.blurb}
              {!pro ? " Pro opens Pomodoro, 52/17, Ultradian and more." : ""}
            </Text>
          )}
        </Card>
      </FadeIn>
    </ScrollView>
  );
}

/** Big two-part switcher, so look and music both stay one tap away. */
function StyleTab({
  label,
  hint,
  active,
  accent,
  onPress,
}: {
  label: string;
  hint: string;
  active: boolean;
  accent: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 12,
        borderRadius: 14,
        backgroundColor: active ? theme.colors.accentSoft : theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: active ? theme.colors.accent : theme.colors.border,
        gap: 3,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: active ? accent : theme.colors.muted }} />
        <Text
          style={{
            color: active ? theme.colors.text : theme.colors.textSoft,
            fontSize: 12,
            fontWeight: "800",
          }}
        >
          {label}
        </Text>
      </View>
      <Text numberOfLines={1} style={{ color: theme.colors.muted, fontSize: 10 }}>
        {hint}
      </Text>
    </Pressable>
  );
}

function Stepper({
  label,
  hint,
  value,
  min,
  max,
  suffix,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 5, borderTopWidth: 1, borderTopColor: theme.colors.border }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontSize: 12.5, fontWeight: "700" }}>{label}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>{hint}</Text>
      </View>
      <Pressable
        onPress={() => onChange(Math.max(min, value - 1))}
        hitSlop={8}
        accessibilityLabel={`${label} less`}
        style={{
          width: 30,
          height: 30,
          borderRadius: 10,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.surfaceAlt,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "800" }}>−</Text>
      </Pressable>
      <Text
        style={{
          minWidth: 64,
          textAlign: "center",
          color: theme.colors.text,
          fontSize: 12,
          fontWeight: "800",
          fontVariant: ["tabular-nums"],
        }}
      >
        {value} {suffix}
      </Text>
      <Pressable
        onPress={() => onChange(Math.min(max, value + 1))}
        hitSlop={8}
        accessibilityLabel={`${label} more`}
        style={{
          width: 30,
          height: 30,
          borderRadius: 10,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.colors.surfaceAlt,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Text style={{ color: theme.colors.text, fontSize: 16, fontWeight: "800" }}>+</Text>
      </Pressable>
    </View>
  );
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 2 }}>
      <Text style={{ flex: 1, color: theme.colors.textSoft, fontSize: 12 }}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
        thumbColor={value ? theme.colors.accentText : theme.colors.muted}
      />
    </View>
  );
}

function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

function fieldStyle(theme: Theme) {
  return {
    width: 84,
    flexGrow: 0,
    textAlign: "center" as const,
    color: theme.colors.text,
    backgroundColor: theme.colors.surfaceAlt,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: 24,
    fontWeight: "800" as const,
  };
}
