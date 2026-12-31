import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";
import { MISSION_MAP } from "../missions/catalog";
import { MissionGame } from "../games";
import { PopIn, Reveal } from "../components/motion";
import { muteSound, startSound, stopSound, unmuteSound } from "../lib/sound";
import { successFeedback } from "../lib/feedback";
import { setNativeAlarmPaused, setVolumeGuard, subscribeVolumeBlocked } from "../lib/alarmEngine";
import { GAME_THEME, ThemeContext } from "../theme";
import type { RingPayload } from "../types";

interface Props {
  ring: RingPayload;
  snoozeUsed: number;
  haptics: boolean;
  backgroundSource?: number | { uri: string };
  onComplete: (missionSeconds?: number) => void;
  onSnooze: () => void;
  /** A deliberate emergency stop. It always exists, so nobody is trapped. */
  onEmergency: () => void;
}

export function Ringing({ ring, snoozeUsed, haptics,   backgroundSource, onComplete, onSnooze, onEmergency }: Props) {
  // Only real mission ids are kept. An unknown id is shown as an error, never
  // replaced by a different game without telling the user.
  const known = ring.missions.filter((mission) => Boolean(MISSION_MAP[mission]));
  const missing = ring.missions.filter((mission) => !MISSION_MAP[mission]);
  const missions = known;
  const [index, setIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [blocked, setBlocked] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [soundPaused, setSoundPaused] = useState(false);
  const [pauseLeft, setPauseLeft] = useState(120);
  const solvedRef = useRef(false);
  const advancingRef = useRef(false);
  const startedRef = useRef(Date.now());
  const blockedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // The native service plays the sound when Android started the alarm, so a
    // second player must not start here.
    if (!ring.native) startSound(ring.sound, ring.ramp, ring.loud);
    if (haptics && Platform.OS !== "web" && !ring.native) {
      Vibration.vibrate([0, 600, 400], true);
    }
    return () => {
      stopSound();
      Vibration.cancel();
    };
  }, [ring.id, ring.sound, ring.ramp, ring.loud, haptics, ring.native]);

  // Volume down and mute do nothing while this screen is in front. Volume up
  // still works, and the guard ends as soon as the screen closes.
  useEffect(() => {
    void setVolumeGuard(true);
    const unsubscribe = subscribeVolumeBlocked(() => {
      setBlocked(true);
      if (blockedTimer.current) clearTimeout(blockedTimer.current);
      blockedTimer.current = setTimeout(() => setBlocked(false), 1600);
    });
    return () => {
      if (blockedTimer.current) clearTimeout(blockedTimer.current);
      unsubscribe();
      void setVolumeGuard(false);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!soundPaused) return;
    const timer = setInterval(() => {
      setPauseLeft((value) => {
        if (value <= 1) {
          setSoundPaused(false);
          if (ring.native) void setNativeAlarmPaused(ring.alarmId ?? null, false);
          else startSound(ring.sound, ring.ramp, ring.loud);
          return 120;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [soundPaused, ring.native, ring.sound, ring.ramp, ring.loud]);

  const solved = () => {
    if (solvedRef.current || advancingRef.current) return;
    successFeedback(haptics);
    if (index + 1 < missions.length) {
      advancingRef.current = true;
      setCompleted(true);
      setTimeout(() => {
        advancingRef.current = false;
        setIndex(index + 1);
        setCompleted(false);
      }, 620);
      return;
    }
    solvedRef.current = true;
    onComplete(Math.max(0, Math.round((Date.now() - startedRef.current) / 1000)));
  };

  // The native ring stores how many snoozes were used. The in-app state is a
  // fallback for the web preview. The lower number wins, so the limit is real.
  const usedSnoozes = Math.max(snoozeUsed, ring.snoozes ?? 0);
  const missionInfo = missions[index] ? MISSION_MAP[missions[index]] : null;
  const snoozeLeft = Math.max(0, ring.snoozeLimit - usedSnoozes);
  const canSnooze = ring.snoozeLimit > 0 && snoozeLeft > 0;
  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar barStyle="light-content" hidden />
      {backgroundSource ? (
        <Image source={backgroundSource} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : null}
      <LinearGradient
        colors={["rgba(43,27,61,0.82)", "rgba(23,15,34,0.88)", "rgba(11,7,16,0.92)"]}
        style={[StyleSheet.absoluteFill, { padding: 18 }]}
      >
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#E3B368", fontSize: 11, letterSpacing: 2, fontWeight: "800" }}>
                {ring.kind === "alarm" ? "REWAKEY ALARM" : "TIMER"} · {time}
              </Text>
              <Text style={{ color: "#FBF4EA", fontSize: 22, fontWeight: "800", marginTop: 3 }}>
                {ring.label || ring.title}
              </Text>
              {ring.extraLoud ? (null) : null}
            </View>
            <Text style={{ color: "#C9B8D6", fontSize: 12 }}>
              {missions.length > 0 ? `${index + 1} / ${missions.length}` : "—"}
            </Text>
          </View>

          {blocked ? (
            <View
              style={{
                marginTop: 10,
                alignSelf: "flex-start",
                backgroundColor: "rgba(227,179,104,0.16)",
                borderWidth: 1,
                borderColor: "rgba(227,179,104,0.5)",
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 6,
              }}
            >
              <Text style={{ color: "#E3B368", fontSize: 11, fontWeight: "800" }}>
                Volume stays at max
              </Text>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 }}>
            {soundPaused ? (
              <Text style={{ color: "#E3B368", fontSize: 11, fontWeight: "800" }}>
                Sound paused for the mission. Rings again in {Math.floor(pauseLeft / 60)}:{String(pauseLeft % 60).padStart(2, "0")}.
              </Text>
            ) : (
              <Pressable
                onPress={() => {
                  // The native service owns the sound when Android started the
                  // alarm, so tell it to pause too. Otherwise the sound never
                  // stopped during the mission.
                  if (ring.native) void setNativeAlarmPaused(ring.alarmId ?? null, true);
                  else stopSound();
                  setPauseLeft(120);
                  setSoundPaused(true);
                }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  backgroundColor: "rgba(227,179,104,0.16)",
                  borderWidth: 1,
                  borderColor: "rgba(227,179,104,0.5)",
                }}
              >
                <Text style={{ color: "#E3B368", fontSize: 11, fontWeight: "800" }}>
                  Pause sound for 2 minutes
                </Text>
              </Pressable>
            )}
          </View>

          <Reveal style={{ flex: 1, marginTop: 16 }}>
            {missions.length === 0 ? (
              <View
                style={{
                  flex: 1,
                  backgroundColor: GAME_THEME.colors.surface,
                  borderRadius: 20,
                  padding: 18,
                  justifyContent: "center",
                  gap: 8,
                }}
              >
                <Text style={{ fontSize: 34 }}>⚠️</Text>
                <Text style={{ color: GAME_THEME.colors.text, fontSize: 16, fontWeight: "800" }}>
                  No mission was set
                </Text>
                <Text style={{ color: GAME_THEME.colors.muted, fontSize: 12, lineHeight: 17 }}>
                  Add a mission next time. Stop this alarm now.
                </Text>
                <Pressable
                  onPress={onEmergency}
                  style={{
                    marginTop: 12,
                    paddingVertical: 14,
                    borderRadius: 999,
                    alignItems: "center",
                    backgroundColor: GAME_THEME.colors.accent,
                  }}
                >
                  <Text style={{ color: GAME_THEME.colors.accentText, fontWeight: "800", fontSize: 13 }}>
                    Stop alarm
                  </Text>
                </Pressable>
              </View>
            ) : (
              <>
                <Text style={{ color: "#E3B368", fontWeight: "800", fontSize: 12, letterSpacing: 1 }}>
                  MISSION {index + 1} OF {missions.length}
                </Text>
                <Text
                  style={{ color: "#FBF4EA", fontSize: 17, fontWeight: "700", marginTop: 2, marginBottom: 10 }}
                >
                  {missionInfo?.emoji} {missionInfo?.name}
                </Text>
                {missing.length > 0 ? (
                  <Text style={{ color: "#FF7B85", fontSize: 10.5, marginBottom: 8 }}>
                    {missing.length} mission on this alarm is not supported in this build. It was skipped.
                  </Text>
                ) : null}

                <View
                  style={{
                    flex: 1,
                    backgroundColor: GAME_THEME.colors.surface,
                    borderRadius: 20,
                    padding: 14,
                    opacity: completed ? 0.35 : 1,
                  }}
                >
                  <ThemeContext.Provider value={GAME_THEME}>
                    {completed ? (
                      <PopIn trigger style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontSize: 46 }}>✅</Text>
                        <Text
                          style={{
                            color: GAME_THEME.colors.text,
                            fontSize: 19,
                            fontWeight: "800",
                            marginTop: 8,
                          }}
                        >
                          Mission done
                        </Text>
                        <Text style={{ color: GAME_THEME.colors.muted }}>Next one…</Text>
                      </PopIn>
                    ) : (
                      <ScrollView
                        contentContainerStyle={{ flexGrow: 1 }}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                      >
                        <MissionGame
                          key={`${ring.id}-${missions[index]}`}
                          id={missions[index]}
                          difficulty={ring.difficulty}
                          target={ring.missionTargets?.[missions[index]]}
                          onSolved={solved}
                          pauseAlarm={() => {
                            // The native service owns the sound on Android,
                            // so a mic mission must pause it there too.
                            if (ring.native) void setNativeAlarmPaused(ring.alarmId ?? null, true);
                            else muteSound();
                          }}
                          resumeAlarm={() => {
                            if (ring.native) void setNativeAlarmPaused(ring.alarmId ?? null, false);
                            else unmuteSound();
                          }}
                        />
                      </ScrollView>
                    )}
                  </ThemeContext.Provider>
                </View>
              </>
            )}
          </Reveal>

          <View style={{ marginTop: 12, gap: 8 }}>
            {canSnooze ? (
              <Pressable
                onPress={onSnooze}
                style={({ pressed }) => ({
                  paddingVertical: 12,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(251,244,234,0.3)",
                  alignItems: "center",
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text style={{ color: "#FBF4EA", fontWeight: "700", fontSize: 13 }}>
                  Snooze {ring.snoozeMin} minutes · {snoozeLeft} left
                </Text>
              </Pressable>
            ) : (
              <Text style={{ color: "#C9B8D6", textAlign: "center", fontSize: 12 }}>
                {ring.snoozeLimit === 0
                  ? "Snooze is off for this alarm. Finish the mission."
                  : "No snoozes left. Finish the mission."}
              </Text>
            )}

            {/* A real way out, so the alarm can never trap anyone. It needs a
                long press, which a sleeping user is unlikely to do by accident. */}
            <Pressable
              onPress={() => setConfirmStop((value) => !value)}
              delayLongPress={1800}
              onLongPress={onEmergency}
              style={{ paddingVertical: 8, alignItems: "center" }}
            >
              <Text style={{ color: "#8E7EA0", fontSize: 11 }}>
                {confirmStop
                  ? "Hold again for 2 seconds to stop this alarm"
                  : "Cannot do the mission? Tap, then hold to stop the alarm"}
              </Text>
            </Pressable>
            {confirmStop ? (
              <Pressable
                onPress={onEmergency}
                style={{
                  paddingVertical: 10,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: "rgba(255,123,133,0.5)",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#FF7B85", fontWeight: "800", fontSize: 12 }}>
                  Emergency stop
                </Text>
              </Pressable>
            ) : null}
          </View>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}
