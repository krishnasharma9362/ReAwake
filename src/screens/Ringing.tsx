import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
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
import { startSound, stopSound } from "../lib/sound";
import { successFeedback } from "../lib/feedback";
import { setVolumeGuard, subscribeVolumeBlocked } from "../lib/alarmEngine";
import { GAME_THEME, ThemeContext } from "../theme";
import type { RingPayload } from "../types";

interface Props {
  ring: RingPayload;
  snoozeUsed: number;
  haptics: boolean;
  onComplete: (missionSeconds?: number) => void;
  onSnooze: () => void;
  /** A deliberate emergency stop. It always exists, so nobody is trapped. */
  onEmergency: () => void;
}

export function Ringing({ ring, snoozeUsed, haptics, onComplete, onSnooze, onEmergency }: Props) {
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
  const solvedRef = useRef(false);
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

  const solved = () => {
    if (solvedRef.current) return;
    successFeedback(haptics);
    if (index + 1 < missions.length) {
      setCompleted(true);
      setTimeout(() => {
        setIndex(index + 1);
        setCompleted(false);
      }, 620);
      return;
    }
    solvedRef.current = true;
    onComplete(Math.max(0, Math.round((Date.now() - startedRef.current) / 1000)));
  };

  const missionInfo = missions[index] ? MISSION_MAP[missions[index]] : null;
  const snoozeLeft = Math.max(0, ring.snoozeLimit - snoozeUsed);
  const canSnooze = ring.snoozeLimit > 0 && snoozeLeft > 0;
  const time = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <View style={StyleSheet.absoluteFill}>
      <StatusBar barStyle="light-content" hidden />
      <LinearGradient
        colors={["#2B1B3D", "#170F22", "#0B0710"]}
        style={[StyleSheet.absoluteFill, { padding: 18 }]}
      >
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: "#E3B368", fontSize: 11, letterSpacing: 2, fontWeight: "800" }}>
                {ring.kind === "alarm" ? "REAWAKE ALARM" : "TIMER"} · {time}
              </Text>
              <Text style={{ color: "#FBF4EA", fontSize: 22, fontWeight: "800", marginTop: 3 }}>
                {ring.label || ring.title}
              </Text>
              {ring.extraLoud ? (
                <Text style={{ color: "#C9B8D6", fontSize: 10, marginTop: 2 }}>
                  Extra-loud · media volume at maximum · silent mode can still lower it
                </Text>
              ) : null}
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
                Volume stays up while the alarm rings
              </Text>
            </View>
          ) : null}

          <View style={{ flex: 1, marginTop: 16 }}>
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
                <Text style={{ color: GAME_THEME.colors.text, fontSize: 18, fontWeight: "800" }}>
                  This alarm has no mission ReAwake can run
                </Text>
                <Text style={{ color: GAME_THEME.colors.textSoft, fontSize: 13, lineHeight: 19 }}>
                  Saved mission ids: {missing.join(", ") || "none"}. The alarm will keep ringing
                  until you stop it. Edit the alarm and pick a mission again.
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
                  <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 14 }}>
                    Stop this alarm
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
                      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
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
                      </View>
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
                          onSolved={solved}
                        />
                      </ScrollView>
                    )}
                  </ThemeContext.Provider>
                </View>
              </>
            )}
          </View>

          <Text style={{ color: "#8E7EA0", textAlign: "center", fontSize: 10, marginBottom: 6 }}>
            Back is blocked. The sound keeps playing if you leave. Finish every mission to stop
            it.
          </Text>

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
                  Snooze {ring.snoozeMin} min · {snoozeLeft} left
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
