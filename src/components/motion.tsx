import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type StyleProp,
  type ViewStyle,
} from "react-native";

/**
 * One place that knows the phone's motion setting. Every animation in the app
 * asks this first, so a user who turned motion off gets a still screen.
 */
let cached = false;

export function useReducedMotion(): boolean {
  const [value, setValue] = useState(cached);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        cached = enabled;
        if (live) setValue(enabled);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      cached = enabled;
      setValue(enabled);
    });
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return value;
}

/** Fade and lift a block on mount. It does nothing when motion is off. */
export function Reveal({
  children,
  delay = 0,
  offset = 10,
  duration = 240,
  style,
}: {
  children: ReactNode;
  delay?: number;
  offset?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const lift = useRef(new Animated.Value(reduced ? 0 : offset)).current;

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      lift.setValue(0);
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(lift, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [delay, duration, lift, opacity, reduced]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY: lift }] }]}>
      {children}
    </Animated.View>
  );
}

/** A small pop for a finished item, such as a solved mission. */
export function PopIn({
  children,
  trigger,
  style,
}: {
  children: ReactNode;
  trigger: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!trigger || reduced) return;
    scale.setValue(0.86);
    const animation = Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 18,
      bounciness: 8,
    });
    animation.start();
    return () => animation.stop();
  }, [reduced, scale, trigger]);

  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}
