import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../theme";
import { useReducedMotion } from "./motion";

type Target = "pro" | "referral" | "mission" | "insights" | "rewarded";

interface Item {
  id: string;
  text: string;
  target: Target;
  proOnly?: boolean;
  freeOnly?: boolean;
  expiresAt?: number;
}

const ITEMS: Item[] = [
  { id: "pro-facts", text: "Pro unlocks all sounds, 5 missions and Wake-up Check.", target: "pro", freeOnly: true },
  { id: "pro-discount", text: "Pro is on sale this week. Tap to see plans.", target: "pro", freeOnly: true },
  { id: "referral", text: "Invite a friend and earn 7 days of Pro.", target: "referral", freeOnly: true },
  { id: "promo", text: "Have a promo code? Redeem it for Pro days.", target: "pro", freeOnly: true },
  { id: "rewarded", text: "Watch one ad to unlock 24 hours of Pro.", target: "rewarded", freeOnly: true },
  { id: "mission", text: "New missions added. Try a fresh wake-up challenge.", target: "mission" },
  { id: "update", text: "ReWakey updated. See what changed.", target: "insights" },
];

export function TopPopdown({
  pro,
  onAction,
}: {
  pro: boolean;
  onAction: (target: Target) => void;
}) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [item, setItem] = useState<Item | null>(null);
  const translateY = useRef(new Animated.Value(-80)).current;
  const shownRef = useRef(false);
  const lastIdRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.timing(translateY, {
      toValue: -80,
      duration: reduced ? 0 : 200,
      useNativeDriver: true,
    }).start(() => {
      setVisible(false);
    });
  };

  useEffect(() => {
    if (shownRef.current) return;
    shownRef.current = true;
    const now = Date.now();
    const pool = ITEMS.filter((entry) => {
      if (entry.expiresAt && entry.expiresAt < now) return false;
      if (pro && entry.freeOnly) return false;
      if (!pro && entry.proOnly) return false;
      return true;
    });
    if (pool.length === 0) return;
    // Avoid repeating the last shown message.
    let next = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && next.id === lastIdRef.current) {
      next = pool.find((entry) => entry.id !== lastIdRef.current) ?? next;
    }
    lastIdRef.current = next.id;
    setItem(next);
    setVisible(true);
    Animated.timing(translateY, {
      toValue: 0,
      duration: reduced ? 0 : 250,
      useNativeDriver: true,
    }).start();
    timerRef.current = setTimeout(dismiss, 3000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [pro]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 10,
      onPanResponderRelease: (_, gesture) => {
        if (Math.abs(gesture.dx) > 30) dismiss();
      },
    }),
  ).current;

  if (!visible || !item) return null;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 999,
        transform: [{ translateY }],
      }}
    >
      <Pressable
        onPress={() => {
          dismiss();
          onAction(item.target);
        }}
        style={{
          marginHorizontal: 12,
          marginTop: Math.max(96, insets.top + 24),
          backgroundColor: theme.colors.surface,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: theme.colors.border,
          padding: 12,
        }}
      >
        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>{item.text}</Text>
      </Pressable>
    </Animated.View>
  );
}
