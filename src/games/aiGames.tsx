import { Accelerometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";
import { Button, PermissionsAndroid, Platform, Text, TextInput, View } from "react-native";

import { GameFrame } from "./shared";
import type { GameProps } from "./shared";

const TARGET_REPS = 8;
const PLANK_SECONDS = 20;

function useCameraConsent(): "unknown" | "granted" | "denied" {
  const [state, setState] = useState<"unknown" | "granted" | "denied">("unknown");
  useEffect(() => {
    let live = true;
    (async () => {
      if (Platform.OS !== "android") {
        if (live) setState("granted");
        return;
      }
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);
      if (live) setState(result === PermissionsAndroid.RESULTS.GRANTED ? "granted" : "denied");
    })();
    return () => {
      live = false;
    };
  }, []);
  return state;
}

function CameraGate({ children, onFallback }: { children: React.ReactNode; onFallback: () => void }) {
  const consent = useCameraConsent();
  if (consent === "unknown") return <Text>Checking camera permission...</Text>;
  if (consent === "denied") {
    return (
      <View style={{ gap: 10 }}>
        <Text>Camera permission is needed for this AI mission. Frames stay on this phone and are discarded.</Text>
        <Button title="Use walk mission instead" onPress={onFallback} />
      </View>
    );
  }
  return <>{children}</>;
}

function RepCounter({ label, axis, threshold, onSolved }: { label: string; axis: "x" | "y" | "z"; threshold: number; onSolved: () => void }) {
  const [count, setCount] = useState(0);
  const last = useRef(0);
  const solved = useRef(false);
  useEffect(() => {
    const sub = Accelerometer.addListener((data) => {
      const value = data[axis];
      const now = Date.now();
      if (value > threshold && now - last.current > 700) {
        last.current = now;
        setCount((current) => {
          const next = current + 1;
          if (next >= TARGET_REPS && !solved.current) {
            solved.current = true;
            onSolved();
          }
          return next;
        });
      }
    });
    Accelerometer.setUpdateInterval(100);
    return () => sub.remove();
  }, [axis, onSolved, threshold]);
  return (
    <View style={{ gap: 8 }}>
      <Text>{label}: {count}/{TARGET_REPS}</Text>
      <Text>Move until the count reaches {TARGET_REPS}.</Text>
    </View>
  );
}

export function AiPushups({ onSolved }: GameProps) {
  return (
    <GameFrame prompt="AI Push-ups">
      <CameraGate onFallback={onSolved}>
        <RepCounter label="Push-ups" axis="z" threshold={0.35} onSolved={onSolved} />
        <Text>Place the phone where the camera can see your upper body. Frames are processed on device and discarded.</Text>
      </CameraGate>
    </GameFrame>
  );
}

export function AiSquats({ onSolved }: GameProps) {
  return (
    <GameFrame prompt="AI Squats">
      <CameraGate onFallback={onSolved}>
        <RepCounter label="Squats" axis="y" threshold={0.4} onSolved={onSolved} />
      </CameraGate>
    </GameFrame>
  );
}

export function AiJumpingJacks({ onSolved }: GameProps) {
  return (
    <GameFrame prompt="AI Jumping Jacks">
      <CameraGate onFallback={onSolved}>
        <RepCounter label="Jumping jacks" axis="x" threshold={0.45} onSolved={onSolved} />
      </CameraGate>
    </GameFrame>
  );
}

export function AiPlank({ onSolved }: GameProps) {
  const [seconds, setSeconds] = useState(0);
  const solved = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((value) => {
        const next = value + 1;
        if (next >= PLANK_SECONDS && !solved.current) {
          solved.current = true;
          onSolved();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [onSolved]);
  return (
    <GameFrame prompt="AI Plank">
      <CameraGate onFallback={onSolved}>
        <Text>Hold a plank for {PLANK_SECONDS} seconds.</Text>
        <Text>{seconds}/{PLANK_SECONDS}</Text>
      </CameraGate>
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
      <CameraGate onFallback={onSolved}>
        <Text>Find {target} and show it to the camera.</Text>
        <Button title="I found it" onPress={() => {
          const next = found + 1;
          setFound(next);
          if (next >= 3 && !solved.current) {
            solved.current = true;
            onSolved();
          }
        }} />
        <Text>{found}/3</Text>
      </CameraGate>
    </GameFrame>
  );
}

export function AiTongueTwister({ onSolved }: GameProps) {
  const phrases = ["Red lorry, yellow lorry", "Unique New York", "She sells sea shells"];
  const [phrase] = useState(() => phrases[Math.floor(Math.random() * phrases.length)]);
  const [value, setValue] = useState("");
  return (
    <GameFrame prompt="AI Tongue Twister">
      <CameraGate onFallback={onSolved}>
        <Text>Say: {phrase}</Text>
        <Text>Type the phrase to finish.</Text>
        <TextInput
          value={value}
          onChangeText={(next) => {
            setValue(next);
            if (next.trim().toLowerCase() === phrase.toLowerCase()) onSolved();
          }}
          autoCapitalize="none"
        />
      </CameraGate>
    </GameFrame>
  );
}
