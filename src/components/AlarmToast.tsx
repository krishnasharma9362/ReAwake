import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alarmTime } from "../lib/time";
import { useTheme } from "../theme";
import type { Alarm } from "../types";

/** "Today" / "Tomorrow" / weekday for the next ring. */
export function dayPhrase(at: Date | null): string {
  if (!at) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const day = new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  const days = Math.round((day - today) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === 7) return "Next week";
  return at.toLocaleDateString(undefined, { weekday: "long" });
}

export interface ToastState {
  kind: "success" | "error";
  alarm: Alarm;
  next: Date | null;
  message?: string | null;
}

/**
 * A short branded notice that slides down from the top of the screen. A saved
 * alarm shows for about three seconds and then slides away. A scheduling error
 * stays until the user closes it, because a lost alarm is serious.
 */
export function AlarmToast({
  toast,
  onClose,
}: {
  toast: ToastState;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const lift = useRef(new Animated.Value(-140)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  // The app clock re-renders the shell every second, so the close callback is
  // kept in a ref. A new callback must not restart the three-second timer.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const failed = toast.kind === "error";

  useEffect(() => {
    lift.setValue(-140);
    opacity.setValue(0);
    Animated.parallel([
      Animated.spring(lift, {
        toValue: 0,
        useNativeDriver: true,
        speed: 16,
        bounciness: 4,
      }),
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();

    if (failed) return;
    const timer = setTimeout(() => {
      if (closing.current) return;
      closing.current = true;
      Animated.parallel([
        Animated.timing(lift, {
          toValue: -140,
          duration: 260,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(opacity, { toValue: 0, duration: 240, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) closeRef.current();
      });
    }, 3000);
    return () => clearTimeout(timer);
  }, [failed, lift, opacity, toast.alarm.id]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.parallel([
      Animated.timing(lift, { toValue: -140, duration: 220, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => closeRef.current());
  };

  return (
    <Animated.View
      // A success notice never takes a tap, so the buttons under it keep
      // working for the three seconds it is on screen.
      pointerEvents={failed ? "box-none" : "none"}
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        paddingTop: Math.max(insets.top, 10) + 6,
        paddingHorizontal: 14,
        opacity,
        transform: [{ translateY: lift }],
        zIndex: 80,
        elevation: 40,
      }}
    >
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: failed ? theme.colors.danger : theme.colors.accentSoft,
          paddingVertical: 12,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 11,
          shadowColor: "#000",
          shadowOpacity: theme.colors.isDark ? 0.45 : 0.16,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
          elevation: 14,
        }}
      >
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: failed ? theme.colors.danger : theme.colors.accent,
          }}
        >
          <Text style={{ color: theme.colors.accentText, fontWeight: "900", fontSize: 16 }}>
            {failed ? "!" : "✓"}
          </Text>
        </View>

        <View style={{ flex: 1 }}>
          <Text
            style={{
              color: theme.colors.text,
              fontWeight: "900",
              fontSize: 14,
              letterSpacing: 0.1,
            }}
          >
            {failed ? "Alarm not scheduled" : "Alarm successfully set"}
          </Text>
          {failed ? (
            <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, lineHeight: 16, marginTop: 2 }}>
              {toast.message ?? "Android did not confirm the alarm. Open Alarm reliability."}
            </Text>
          ) : (
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, marginTop: 2 }}>
              {alarmTime(toast.alarm)}
              {toast.next ? ` · ${dayPhrase(toast.next)}` : ""}
              {toast.alarm.label ? ` · ${toast.alarm.label}` : ""}
            </Text>
          )}
        </View>

        {failed ? (
          <Pressable onPress={close} hitSlop={12} accessibilityLabel="Close error">
            <Text style={{ color: theme.colors.muted, fontSize: 20 }}>×</Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}
