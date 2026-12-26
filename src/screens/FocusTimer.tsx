import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MusicPanel } from "../components/MusicPanel";
import { TIMER_THEMES, timerTheme } from "../lib/timerThemes";
import { timerMethod } from "../lib/timerMethods";
import { formatTimer } from "../lib/time";
import type { SoundId, TimerMethodId, TimerPhase, TimerThemeId } from "../types";

/**
 * Full-screen timer. While it runs, nothing else of the app is on screen:
 * only the clock, the phase and the controls.
 */
export function FocusTimer({
  remaining,
  total,
  phase,
  methodId,
  round,
  paused,
  themeId,
  pro,
  musicId,
  musicPlaying,
  onPause,
  onResume,
  onStop,
  onTheme,
  onUpgrade,
  onMusic,
  onToggleMusic,
  onBreak,
  onSkipBreak,
  breakKind,
  cycles,
  sinceLongBreak,
  longBreakAfter,
}: {
  remaining: number;
  total: number;
  phase: TimerPhase;
  methodId: TimerMethodId;
  round: number;
  paused: boolean;
  themeId: TimerThemeId;
  pro: boolean;
  musicId: SoundId;
  musicPlaying: boolean;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onTheme: (theme: TimerThemeId) => void;
  onUpgrade: () => void;
  onMusic: (id: SoundId) => void;
  onToggleMusic: () => void;
  /** Start a manual break with this many minutes. The focus time is saved. */
  onBreak: (minutes: number) => void;
  /** End a break now and go back to the focus timer. */
  onSkipBreak: () => void;
  breakKind: "manual" | "short" | "long" | null;
  /** Finished focus sessions in this run. */
  cycles: number;
  sinceLongBreak: number;
  longBreakAfter: number;
}) {
  const look = timerTheme(themeId);
  const method = timerMethod(methodId);
  const { width, height } = useWindowDimensions();
  const progress = total > 0 ? Math.min(1, Math.max(0, 1 - remaining / total)) : 0;
  const pulse = useRef(new Animated.Value(0.35)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const [panel, setPanel] = useState<"none" | "theme" | "music">("none");
  const [breakOpen, setBreakOpen] = useState(false);
  const [customBreak, setCustomBreak] = useState("");

  // The dial and the digits share one size, so the time always fits inside.
  const dial = Math.round(Math.min(width - 64, height * 0.4, 300));
  const clockSize = Math.round(dial * (look.clock === "thin" ? 0.21 : 0.235));

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, [fade]);

  useEffect(() => {
    if (paused) {
      pulse.setValue(0.35);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 1100, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [paused, pulse]);

  const resting = phase === "rest";
  const tint = look.accent;
  const breakLabel = breakKind === "manual" ? "MANUAL BREAK" : breakKind === "long" ? "LONG BREAK" : "BREAK";

  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar barStyle={look.lightBar ? "light-content" : "dark-content"} />
      <LinearGradient colors={look.gradient} style={StyleSheet.absoluteFill}>
        <SafeAreaView style={{ flex: 1, paddingHorizontal: 22 }} edges={["top", "bottom", "left", "right"]}>
          <Animated.View style={{ flex: 1, opacity: fade }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginTop: 6,
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                <Animated.View
                  style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tint, opacity: pulse }}
                />
                <Text style={{ color: look.text, fontSize: 10, fontWeight: "800", letterSpacing: 2.2 }}>
                  {paused ? "PAUSED" : resting ? breakLabel : "FOCUS"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                <Pressable onPress={() => setPanel(panel === "music" ? "none" : "music")} hitSlop={12}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    {musicPlaying ? (
                      <Animated.View
                        style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tint, opacity: pulse }}
                      />
                    ) : null}
                    <Text style={{ color: look.text, fontSize: 11, fontWeight: "800", letterSpacing: 0.4 }}>
                      ♪ Music
                    </Text>
                  </View>
                </Pressable>
                <Pressable onPress={onStop} hitSlop={12}>
                  <Text style={{ color: look.soft, fontSize: 24, lineHeight: 26 }}>×</Text>
                </Pressable>
              </View>
            </View>

            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <View style={{ width: dial, height: dial }}>
                <Dial progress={progress} tint={tint} track={look.track} size={dial} />
                <View
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    alignItems: "center",
                    justifyContent: "center",
                    paddingHorizontal: dial * 0.12,
                  }}
                >
                  <Text
                    style={{
                      color: look.text,
                      fontSize: clockSize,
                      fontWeight: look.clock === "thin" ? "300" : "800",
                      letterSpacing: look.clock === "thin" ? 0 : -1.5,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatTimer(remaining)}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: look.soft,
                      fontSize: 9,
                      letterSpacing: 1.2,
                      fontWeight: "700",
                      marginTop: 2,
                      textAlign: "center",
                    }}
                  >
                    {resting
                      ? `${paused ? "PAUSED " : ""}BREAK · ${method.name.toUpperCase()}`
                      : `${method.name.toUpperCase()}${cycles > 0 ? ` · ${cycles} DONE` : ""}`}
                  </Text>
                </View>
              </View>
            </View>

            <Text
              style={{
                color: look.soft,
                textAlign: "center",
                fontSize: 11,
                lineHeight: 16,
                marginBottom: 12,
              }}
            >
              {resting
                ? breakKind === "manual"
                  ? "Manual break. Your focus time is saved and starts again when the break ends."
                  : `Break time. Focus ${sinceLongBreak}/${longBreakAfter} towards the long break.`
                : paused
                  ? "Paused. The session waits for you."
                  : `Ends at ${endLabel(remaining)}.`}
            </Text>

            {panel === "music" ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: look.track,
                  borderRadius: 16,
                  padding: 10,
                  marginBottom: 10,
                  maxHeight: 232,
                }}
              >
                <ScrollView showsVerticalScrollIndicator={false}>
                  <MusicPanel
                    palette={{
                      text: look.text,
                      soft: look.soft,
                      track: look.track,
                      accent: look.accent,
                      accentText: look.buttonText,
                      surface: look.track,
                    }}
                    musicId={musicId}
                    playing={musicPlaying}
                    pro={pro}
                    onMusic={onMusic}
                    onToggle={onToggleMusic}
                    onUpgrade={onUpgrade}
                  />
                </ScrollView>
              </View>
            ) : null}

            {panel === "theme" ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: look.track,
                  borderRadius: 16,
                  padding: 8,
                  gap: 4,
                  marginBottom: 10,
                }}
              >
                {TIMER_THEMES.map((item) => {
                  const selected = item.id === themeId;
                  const locked = item.pro && !pro;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => (locked ? onUpgrade() : onTheme(item.id))}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingVertical: 7,
                        paddingHorizontal: 8,
                        borderRadius: 10,
                        backgroundColor: selected ? item.accent : "transparent",
                      }}
                    >
                      <View
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 6,
                          backgroundColor: item.gradient[0],
                          borderWidth: 1,
                          borderColor: item.track,
                        }}
                      />
                      <Text
                        style={{
                          flex: 1,
                          color: selected ? item.buttonText : look.text,
                          fontSize: 12,
                          fontWeight: "700",
                        }}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={{
                          color: selected ? item.buttonText : look.soft,
                          fontSize: 10,
                        }}
                      >
                        {locked ? "🔒 PRO" : selected ? "ON" : ""}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {breakOpen ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: look.track,
                  borderRadius: 16,
                  padding: 10,
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <Text style={{ color: look.soft, fontSize: 10, letterSpacing: 1.4, fontWeight: "800" }}>
                  BREAK LENGTH
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {[5, 10, 15, 20].map((minutes) => (
                    <Pressable
                      key={minutes}
                      onPress={() => {
                        setBreakOpen(false);
                        onBreak(minutes);
                      }}
                      style={{
                        flexGrow: 1,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: 999,
                        alignItems: "center",
                        backgroundColor: tint,
                      }}
                    >
                      <Text style={{ color: look.buttonText, fontWeight: "800", fontSize: 12 }}>
                        {minutes} min
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <TextInput
                    value={customBreak}
                    onChangeText={(text) => setCustomBreak(text.replace(/[^0-9]/g, "").slice(0, 3))}
                    placeholder="Custom minutes"
                    placeholderTextColor={look.soft}
                    keyboardType="number-pad"
                    style={{
                      flex: 1,
                      color: look.text,
                      borderWidth: 1,
                      borderColor: look.track,
                      borderRadius: 10,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                      fontSize: 13,
                    }}
                  />
                  <Pressable
                    onPress={() => {
                      const minutes = Number(customBreak);
                      if (!Number.isFinite(minutes) || minutes < 1 || minutes > 180) return;
                      setBreakOpen(false);
                      setCustomBreak("");
                      onBreak(Math.round(minutes));
                    }}
                    style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, backgroundColor: tint }}
                  >
                    <Text style={{ color: look.buttonText, fontWeight: "800", fontSize: 12 }}>Start</Text>
                  </Pressable>
                </View>
                <Pressable onPress={() => setBreakOpen(false)} style={{ paddingVertical: 4 }}>
                  <Text style={{ color: look.soft, textAlign: "center", fontSize: 11 }}>Cancel</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={{ flexDirection: "row", gap: 8, marginBottom: 10 }}>
              <Pressable
                onPress={paused ? onResume : onPause}
                style={{
                  flex: 1.3,
                  paddingVertical: 15,
                  borderRadius: 999,
                  alignItems: "center",
                  backgroundColor: tint,
                }}
              >
                <Text
                  style={{ color: look.buttonText, fontWeight: "800", fontSize: 14, letterSpacing: 0.3 }}
                >
                  {paused ? "Resume" : "Pause"}
                </Text>
              </Pressable>

              {resting ? (
                <Pressable
                  onPress={onSkipBreak}
                  style={{
                    flex: 1,
                    paddingVertical: 15,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: look.track,
                  }}
                >
                  <Text style={{ color: look.text, fontWeight: "700", fontSize: 13 }}>Skip break</Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => setBreakOpen((value) => !value)}
                  style={{
                    flex: 1,
                    paddingVertical: 15,
                    paddingHorizontal: 14,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: look.track,
                  }}
                >
                  <Text style={{ color: look.text, fontWeight: "700", fontSize: 13 }}>Break</Text>
                </Pressable>
              )}

              <Pressable
                onPress={() => setPanel(panel === "theme" ? "none" : "theme")}
                style={{
                  paddingVertical: 15,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: look.track,
                }}
              >
                <Text style={{ color: look.text, fontWeight: "700", fontSize: 13 }}>Look</Text>
              </Pressable>
              <Pressable
                onPress={onStop}
                style={{
                  paddingVertical: 15,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: look.track,
                }}
              >
                <Text style={{ color: look.text, fontWeight: "700", fontSize: 13 }}>End</Text>
              </Pressable>
            </View>

            <Text style={{ color: look.soft, textAlign: "center", fontSize: 10, opacity: 0.7 }}>
              The timer stays in your notification panel after you close the app. A phone alert
              rings when it ends.
            </Text>
          </Animated.View>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

function endLabel(remaining: number): string {
  const at = new Date(Date.now() + remaining);
  return at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** 60 ticks around the clock. Filled ticks show how far the timer is. */
function Dial({ progress, tint, track, size }: { progress: number; tint: string; track: string; size: number }) {
  const ticks = 60;
  const filled = Math.round(progress * ticks);

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      {Array.from({ length: ticks }, (_, index) => {
        const major = index % 5 === 0;
        const active = index < filled;
        return (
          <View
            key={index}
            pointerEvents="none"
            style={{
              position: "absolute",
              width: size,
              height: size,
              transform: [{ rotate: `${index * 6}deg` }],
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: major ? 2.5 : 1.5,
                height: major ? size * 0.055 : size * 0.035,
                borderRadius: 2,
                backgroundColor: active ? tint : track,
                opacity: active ? 1 : 0.55,
              }}
            />
          </View>
        );
      })}
    </View>
  );
}
