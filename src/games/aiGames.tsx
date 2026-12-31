import { Accelerometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";
import { Button, Platform, Text, TextInput, View } from "react-native";

import { GameFrame } from "./shared";
import type { GameProps } from "./shared";
import {
  AI_HUNT_ITEMS,
  aiPlankTarget,
  aiRepTarget,
  textCheck,
} from "../lib/gameLogic";

/**
 * The AI movement missions count real movement with the phone sensor and do
 * not open the camera. Frames stay private because no frame is read. Every
 * mission has a tap fallback, so no user is stuck when a sensor is missing.
 */
function RepCounter({
  label,
  axis,
  threshold,
  target,
  onSolved,
}: {
  label: string;
  axis: "x" | "y" | "z";
  threshold: number;
  target: number;
  onSolved: () => void;
}) {
  const [count, setCount] = useState(0);
  const last = useRef(0);
  const solved = useRef(false);

  const add = () => {
    if (solved.current) return;
    const now = Date.now();
    if (now - last.current < 350) return;
    last.current = now;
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
    if (Platform.OS === "web") {
      // The web preview has no motion sensor. The tap fallback still works.
      return undefined;
    }
    try {
      Accelerometer.setUpdateInterval(100);
      sub = Accelerometer.addListener((data) => {
        if (data[axis] > threshold) add();
      });
    } catch {
      // The tap fallback still works.
    }
    return () => {
      sub?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [axis, threshold, target]);

  return (
    <View style={{ gap: 10 }}>
      <Text>{label}: {count}/{target}</Text>
      <Text>Move the phone for each rep, or tap the button.</Text>
      <Button title={`Tap for one ${label.toLowerCase()}`} onPress={add} />
    </View>
  );
}

export function AiPushups({ target, onSolved }: GameProps) {
  const reps = aiRepTarget(target);
  return (
    <GameFrame prompt="AI Push-ups">
      <RepCounter label="Push-ups" axis="z" threshold={0.35} target={reps} onSolved={onSolved} />
      <Text>Hold the phone near your chest and do {reps} push-ups. No camera is used.</Text>
    </GameFrame>
  );
}

export function AiSquats({ target, onSolved }: GameProps) {
  const reps = aiRepTarget(target);
  return (
    <GameFrame prompt="AI Squats">
      <RepCounter label="Squats" axis="y" threshold={0.4} target={reps} onSolved={onSolved} />
      <Text>Keep the phone in your pocket and do {reps} squats. No camera is used.</Text>
    </GameFrame>
  );
}

export function AiJumpingJacks({ target, onSolved }: GameProps) {
  const reps = aiRepTarget(target);
  return (
    <GameFrame prompt="AI Jumping Jacks">
      <RepCounter label="Jumping jacks" axis="x" threshold={0.45} target={reps} onSolved={onSolved} />
      <Text>Keep the phone in your hand and do {reps} jumping jacks. No camera is used.</Text>
    </GameFrame>
  );
}

export function AiPlank({ target, onSolved }: GameProps) {
  const goal = aiPlankTarget(target);
  const [seconds, setSeconds] = useState(0);
  const solved = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((value) => {
        const next = value + 1;
        if (next >= goal && !solved.current) {
          solved.current = true;
          onSolved();
        }
        return Math.min(goal, next);
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [onSolved, goal]);
  return (
    <GameFrame prompt="AI Plank">
      <Text>Hold a plank for {goal} seconds. The timer runs while this screen is open.</Text>
      <Text style={{ fontSize: 32, fontWeight: "800", marginTop: 12 }}>{seconds}/{goal}</Text>
    </GameFrame>
  );
}

export function AiHunt({ onSolved }: GameProps) {
  const items = ["a cup", "a book", "a key", "a shoe", "a phone"];
  const [target] = useState(() => items[Math.floor(Math.random() * items.length)]);
  const [found, setFound] = useState(0);
  const solved = useRef(false);
  return (
    <GameFrame prompt="AI Hunt">
      <Text>Find {AI_HUNT_ITEMS} items in your room. Start with {target}.</Text>
      <Text style={{ fontSize: 28, fontWeight: "800", marginVertical: 10 }}>{found}/{AI_HUNT_ITEMS}</Text>
      <Button
        title="I found it"
        onPress={() => {
          if (solved.current) return;
          const next = found + 1;
          setFound(Math.min(AI_HUNT_ITEMS, next));
          if (next >= AI_HUNT_ITEMS) {
            solved.current = true;
            onSolved();
          }
        }}
      />
    </GameFrame>
  );
}

export function AiTongueTwister({ onSolved }: GameProps) {
  const phrases = ["Red lorry, yellow lorry", "Unique New York", "She sells sea shells"];
  const [phrase] = useState(() => phrases[Math.floor(Math.random() * phrases.length)]);
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  // This mission only checks typed text. It must not need camera access.
  return (
    <GameFrame prompt="AI Tongue Twister" hint="Say the line out loud, then type it.">
      <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 6 }}>{phrase}</Text>
      <Text>Type the phrase to finish.</Text>
      {wrong ? <Text style={{ color: "#D8442F", fontWeight: "700", marginTop: 6 }}>Not the same yet. Try again.</Text> : null}
      <TextInput
        value={value}
        onChangeText={(next) => {
          if (solved.current) return;
          setValue(next);
          setWrong(false);
          const result = textCheck(next, phrase);
          if (result === "correct") {
            solved.current = true;
            onSolved();
          } else if (result === "wrong") setWrong(true);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        style={{ borderWidth: 1, borderColor: "#888", borderRadius: 10, padding: 10, marginTop: 10 }}
      />
    </GameFrame>
  );
}
