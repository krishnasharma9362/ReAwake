import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, Text, View } from "react-native";
import { useTheme } from "../theme";

const MESSAGES = [
  { id: "pro1", text: "Pro unlocks all sounds and missions", target: "pro" as const },
  { id: "ref", text: "Invite a friend, earn Pro time", target: "referral" as const },
  { id: "mission", text: "New missions available today", target: "mission" as const },
];

export function TopPopdown({ pro, onAction }: { pro: boolean; onAction: (t: string) => void }) {
  const theme = useTheme();
  const [visible, setVisible] = useState(true);
  const [index, setIndex] = useState(0);
  const translate = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const pool = pro ? MESSAGES.filter((m) => m.target !== "pro") : MESSAGES;
    const pick = Math.floor(Math.random() * pool.length);
    setIndex(pick);
    timer.current = setTimeout(() => setVisible(false), 3000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [pro]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6,
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) > 40) setVisible(false);
      },
    }),
  ).current;

  if (!visible) return null;
  const msg = (pro ? MESSAGES.filter((m) => m.target !== "pro") : MESSAGES)[index % (pro ? MESSAGES.filter((m) => m.target !== "pro").length : MESSAGES.length)];

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 999,
        backgroundColor: theme.colors.surface,
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        transform: [{ translateY: translate }],
      }}
    >
      <Pressable onPress={() => onAction(msg.target)}>
        <Text style={{ color: theme.colors.text }}>{msg.text}</Text>
      </Pressable>
    </Animated.View>
  );
}
