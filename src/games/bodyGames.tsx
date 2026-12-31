import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from "expo-audio";
import { Accelerometer, Pedometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme";
import { Button } from "../components/ui";
import {
  SCREAM_SKIP_TAPS,
  screamTarget,
  shakeTarget,
  tapFrenzyTarget,
  walkTarget,
} from "../lib/gameLogic";
import { GameFrame, type GameProps } from "./shared";

export function ShakeIt({ target: targetProp, onSolved }: GameProps) {
  const target = shakeTarget(targetProp);
  const [count, setCount] = useState(0);
  const [sensor, setSensor] = useState<"checking" | "on" | "off">("checking");
  const last = useRef(0);
  const solved = useRef(false);
  const theme = useTheme();

  const add = () => {
    if (solved.current) return;
    setCount((current) => {
      const next = current + 1;
      if (next >= target && !solved.current) {
        solved.current = true;
        onSolved();
      }
      return Math.min(target, next);
    });
  };

  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    let mounted = true;
    Accelerometer.isAvailableAsync()
      .then((available) => {
        if (!mounted) return;
        if (!available || Platform.OS === "web") {
          setSensor("off");
          return;
        }
        Accelerometer.setUpdateInterval(80);
        sub = Accelerometer.addListener(({ x, y, z }) => {
          const force = Math.sqrt(x * x + y * y + z * z);
          const now = Date.now();
          if (force > 1.6 && now - last.current > 140) {
            last.current = now;
            add();
          }
        });
        setSensor("on");
      })
      .catch(() => setSensor("off"));
    return () => {
      mounted = false;
      sub?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return (
    <GameFrame
      prompt="Shake the phone"
      hint={
        sensor === "off"
          ? "No motion sensor here. Tap the pad instead."
          : `Shake it ${target} times to prove you are up.`
      }
    >
      <View style={{ alignItems: "center", gap: 16, marginTop: 8 }}>
        <Text style={{ fontSize: 64 }}>{count > target / 2 ? "🙌" : "📳"}</Text>
        <Counter count={count} target={target} />
        <Bar count={count} target={target} />
        {sensor !== "on" ? <Button title="Tap to count" onPress={add} /> : null}
        <Pressable onPress={add} style={{ padding: 8 }}>
          <Text style={{ color: theme.colors.muted }}>Sensor not working? Tap here.</Text>
        </Pressable>
      </View>
    </GameFrame>
  );
}

/** Real step counting. The phone must move with the user, so they get up. */
export function WalkIt({ target: targetProp, onSolved }: GameProps) {
  const target = walkTarget(targetProp);
  const [steps, setSteps] = useState(0);
  const [sensor, setSensor] = useState<"checking" | "on" | "off">("checking");
  const [note, setNote] = useState<string | null>(null);
  const solved = useRef(false);
  const theme = useTheme();

  const add = (amount: number) => {
    if (solved.current) return;
    setSteps((current) => {
      const next = current + amount;
      if (next >= target && !solved.current) {
        solved.current = true;
        onSolved();
      }
      return Math.min(target, next);
    });
  };

  useEffect(() => {
    let sub: { remove: () => void } | null = null;
    let mounted = true;

    const start = async () => {
      if (Platform.OS === "web") {
        setSensor("off");
        setNote("The phone app counts steps. Tap the pad here.");
        return;
      }
      try {
        const permission = await Pedometer.requestPermissionsAsync();
        if (!mounted) return;
        if (!permission.granted) {
          setSensor("off");
          setNote("Step access is blocked in phone settings. Tap the pad instead.");
          return;
        }
        const available = await Pedometer.isAvailableAsync();
        if (!mounted) return;
        if (!available) {
          setSensor("off");
          setNote("This phone has no step counter. Tap the pad instead.");
          return;
        }
        sub = Pedometer.watchStepCount(({ steps: delta }) => {
          add(Math.max(0, delta));
        });
        setSensor("on");
      } catch {
        if (mounted) {
          setSensor("off");
          setNote("The step counter did not start. Tap the pad instead.");
        }
      }
    };

    void start();
    return () => {
      mounted = false;
      sub?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return (
    <GameFrame
      prompt="Walk to stop the alarm"
      hint={
        sensor === "on"
          ? `Stand up and walk. ${target} steps to go.`
          : (note ?? "Step counter is starting…")
      }
    >
      <View style={{ alignItems: "center", gap: 16, marginTop: 8 }}>
        <Text style={{ fontSize: 60 }}>{steps > target / 2 ? "🏃" : "🚶"}</Text>
        <Counter count={steps} target={target} suffix="steps" />
        <Bar count={steps} target={target} />
        <Text style={{ color: theme.colors.muted, fontSize: 11, textAlign: "center" }}>
          Keep the phone in your hand or pocket while you walk.
        </Text>
        {sensor !== "on" ? <Button title="Tap to count steps" onPress={() => add(2)} /> : null}
      </View>
    </GameFrame>
  );
}

/**
 * Shout detection with the microphone. The alarm is paused while the game
 * runs, through the native service on Android, so the meter hears the user
 * and not the alarm.
 */
export function ScreamIt({ difficulty, target: targetProp, onSolved, pauseAlarm, resumeAlarm }: GameProps) {
  const target = screamTarget(targetProp, difficulty);
  const recorder = useAudioRecorder({ ...RecordingPresets.LOW_QUALITY, isMeteringEnabled: true });
  const [level, setLevel] = useState(0);
  const [held, setHeld] = useState(0);
  const [state, setState] = useState<"checking" | "on" | "off">("checking");
  const [note, setNote] = useState<string | null>(null);
  const [fallback, setFallback] = useState(0);
  const [quietSeconds, setQuietSeconds] = useState(0);
  const theme = useTheme();
  const solved = useRef(false);

  // If the mic runs but never hears a loud sound (for example a broken mic),
  // a help button appears after 15 seconds. No user is stuck in a loop.
  useEffect(() => {
    if (state !== "on") return;
    const timer = setInterval(() => setQuietSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [state]);

  useEffect(() => {
    let mounted = true;
    let poll: ReturnType<typeof setInterval> | null = null;

    const start = async () => {
      if (Platform.OS === "web") {
        setState("off");
        setNote("The mic mission needs the phone app.");
        return;
      }
      try {
        const permission = await requestRecordingPermissionsAsync();
        if (!mounted) return;
        if (!permission.granted) {
          setState("off");
          setNote("Mic access is blocked. Allow it in phone settings, or tap to skip.");
          return;
        }
        await recorder.prepareToRecordAsync();
        if (!mounted) return;
        recorder.record();
        pauseAlarm?.();
        setState("on");

        poll = setInterval(() => {
          const status = recorder.getStatus();
          const db = typeof status.metering === "number" ? status.metering : -160;
          // -160 dB is silence. A shout is around -20 dB and higher.
          const loud = db > -24;
          setLevel(Math.min(1, Math.max(0, (db + 55) / 45)));
          if (!loud) return;
          setHeld((current) => {
            const next = current + 160;
            if (next >= target && !solved.current) {
              solved.current = true;
              resumeAlarm?.();
              onSolved();
            }
            return Math.min(target, next);
          });
        }, 160);
      } catch {
        if (mounted) {
          setState("off");
          setNote("The mic did not start. Tap to skip this mission.");
        }
      }
    };

    void start();
    return () => {
      mounted = false;
      if (poll) clearInterval(poll);
      resumeAlarm?.();
      recorder.stop().catch(() => undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, recorder]);

  const skip = () => {
    if (solved.current) return;
    const next = fallback + 1;
    setFallback(next);
    if (next >= SCREAM_SKIP_TAPS) {
      solved.current = true;
      resumeAlarm?.();
      onSolved();
    }
  };

  return (
    <GameFrame
      prompt="Shout to stop the alarm"
      hint={
        state === "on"
          ? "Hold a loud shout. The alarm has paused so the mic hears you."
          : (note ?? "Starting the mic…")
      }
    >
      <View style={{ alignItems: "center", gap: 16, marginTop: 8 }}>
        <Text style={{ fontSize: 60 }}>{level > 0.55 ? "🗣️" : "📣"}</Text>
        <View
          style={{
            width: 150,
            height: 150,
            borderRadius: 75,
            borderWidth: 8,
            borderColor: level > 0.55 ? theme.colors.accent : theme.colors.ringTrack,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontSize: 34, fontWeight: "900", color: theme.colors.text }}>
            {Math.round(level * 100)}
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 10 }}>LOUDNESS</Text>
        </View>
        <Bar count={held} target={target} />
        <Counter count={held} target={target} suffix="ms loud" />
        {state !== "on" || quietSeconds >= 15 ? (
          <Button
            title={
              state !== "on"
                ? `Tap to skip (${SCREAM_SKIP_TAPS - fallback} taps)`
                : `Mic not picking up? Tap ${SCREAM_SKIP_TAPS - fallback} more times to continue`
            }
            onPress={skip}
          />
        ) : null}
      </View>
    </GameFrame>
  );
}

export function TapFrenzy({ target: targetProp, onSolved }: GameProps) {
  const target = tapFrenzyTarget(targetProp);
  const [count, setCount] = useState(0);
  const solved = useRef(false);
  const theme = useTheme();
  const done = count >= target;

  return (
    <GameFrame prompt="Tap the pad" hint={`${target} taps. Quick, before you sleep again.`}>
      <Pressable
        onPress={() => {
          if (solved.current) return;
          const next = count + 1;
          setCount(next);
          if (next >= target) {
            solved.current = true;
            onSolved();
          }
        }}
        disabled={done}
        style={{
          flex: 1,
          minHeight: 240,
          borderRadius: 28,
          backgroundColor: done ? theme.colors.success : theme.colors.accent,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontSize: 58 }}>👆</Text>
        <Text style={{ color: theme.colors.accentText, fontSize: 42, fontWeight: "900" }}>
          {count}
        </Text>
        <Text style={{ color: theme.colors.accentText, opacity: 0.7 }}>of {target}</Text>
      </Pressable>
      <View
        style={{
          height: 10,
          borderRadius: 5,
          backgroundColor: theme.colors.ringTrack,
          marginTop: 16,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${Math.min(100, (count / target) * 100)}%`,
            height: 10,
            backgroundColor: theme.colors.accent,
          }}
        />
      </View>
    </GameFrame>
  );
}

function Counter({ count, target, suffix }: { count: number; target: number; suffix?: string }) {
  const theme = useTheme();
  return (
    <Text style={{ color: theme.colors.text, fontSize: 30, fontWeight: "800" }}>
      {count} / {target}
      {suffix ? <Text style={{ fontSize: 13, color: theme.colors.muted }}> {suffix}</Text> : null}
    </Text>
  );
}

function Bar({ count, target }: { count: number; target: number }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: "86%",
        height: 12,
        borderRadius: 6,
        backgroundColor: theme.colors.ringTrack,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.min(100, (count / target) * 100)}%`,
          height: 12,
          backgroundColor: theme.colors.accent,
        }}
      />
    </View>
  );
}

export const bodyStyles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
});
