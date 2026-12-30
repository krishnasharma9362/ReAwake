import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, type ReactNode } from "react";
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { useTheme, type Theme } from "../theme";
import { useReducedMotion } from "./motion";

/** Card with a soft top light, like premium alarm apps use. */
export function Card({
  children,
  style,
  glow,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  glow?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderRadius: 22,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: theme.colors.border,
          padding: 17,
          overflow: "hidden",
          shadowColor: "#000",
          shadowOpacity: theme.colors.isDark ? 0.45 : 0.10,
          shadowRadius: 22,
          shadowOffset: { width: 0, height: 10 },
          elevation: 6,
        },
        glow ? { borderColor: theme.colors.accentSoft } : null,
        style,
      ]}
    >
      {/* Glassy top light. It makes a flat card look like a raised panel. */}
      <LinearGradient
        pointerEvents="none"
        colors={[
          theme.colors.isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.85)",
          "rgba(255,255,255,0)",
        ]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 90,
        }}
      />
      {children}
    </View>
  );
}

export function HeroGradient({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useTheme();
  return (
    <View style={[{ borderRadius: 26, overflow: "hidden" }, style]}>
      <LinearGradient
        colors={theme.colors.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ padding: 18 }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 260,
            height: 260,
            borderRadius: 130,
            backgroundColor: theme.colors.glow,
            top: -190,
            right: -110,
            opacity: 0.7,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            width: 200,
            height: 200,
            borderRadius: 100,
            backgroundColor: theme.colors.glow,
            bottom: -170,
            left: -70,
            opacity: 0.35,
          }}
        />
        {children}
      </LinearGradient>
    </View>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const theme = useTheme();
  return (
    <Text
      style={[
        {
          color: theme.colors.muted,
          fontSize: 10,
          letterSpacing: 1.9,
          textTransform: "uppercase",
          fontWeight: "800",
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  style,
  compact,
  testID,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "ghost" | "soft" | "danger";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: to,
      useNativeDriver: true,
      speed: 40,
      bounciness: 6,
    }).start();
  };

  const radius = compact ? 12 : 16;
  const padding = compact ? 9 : 13;

  return (
    <Animated.View style={[{ transform: [{ scale }] }, disabled ? { opacity: 0.45 } : null, style]}>
      <Pressable
        accessibilityRole="button"
        testID={testID}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => spring(0.96)}
        onPressOut={() => spring(1)}
        style={{ borderRadius: radius, overflow: "hidden" }}
      >
        {variant === "primary" ? (
          <LinearGradient
            colors={[theme.colors.accent, theme.colors.accentAlt]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingVertical: padding,
              paddingHorizontal: compact ? 12 : 18,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radius,
            }}
          >
            <Text
              style={{
                color: theme.colors.accentText,
                fontWeight: "800",
                fontSize: compact ? 12 : 14,
                letterSpacing: 0.3,
              }}
            >
              {title}
            </Text>
          </LinearGradient>
        ) : (
          <View
            style={{
              paddingVertical: padding,
              paddingHorizontal: compact ? 12 : 18,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: radius,
              backgroundColor: variant === "soft" ? theme.colors.accentSoft : "transparent",
              borderWidth: variant === "ghost" || variant === "danger" ? 1 : 0,
              borderColor: variant === "danger" ? theme.colors.danger : theme.colors.border,
            }}
          >
            <Text
              style={{
                color:
                  variant === "danger"
                    ? theme.colors.danger
                    : variant === "soft"
                      ? theme.colors.text
                      : theme.colors.textSoft,
                fontWeight: variant === "soft" ? "700" : "600",
                fontSize: compact ? 12 : 14,
                letterSpacing: 0.2,
              }}
            >
              {title}
            </Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

/** Small selectable pill, used for methods, categories and presets. */
export function Chip({
  label,
  selected,
  onPress,
  locked,
  tone,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  locked?: boolean;
  tone?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: selected ? (tone ?? theme.colors.accent) : theme.colors.surfaceAlt,
        borderWidth: 1,
        borderColor: selected ? (tone ?? theme.colors.accent) : theme.colors.border,
        opacity: pressed ? 0.8 : 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
      })}
    >
      <Text
        style={{
          color: selected ? theme.colors.accentText : theme.colors.textSoft,
          fontWeight: "700",
          fontSize: 12,
        }}
      >
        {label}
      </Text>
      {locked ? (
        <Text style={{ color: selected ? theme.colors.accentText : theme.colors.muted, fontSize: 10 }}>🔒</Text>
      ) : null}
    </Pressable>
  );
}

export function Pill({
  children,
  tone = "plain",
}: {
  children: ReactNode;
  tone?: "plain" | "accent" | "success" | "danger";
}) {
  const theme = useTheme();
  const color =
    tone === "accent"
      ? theme.colors.accent
      : tone === "success"
        ? theme.colors.success
        : tone === "danger"
          ? theme.colors.danger
          : theme.colors.textSoft;
  return (
    <View
      style={{
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: theme.colors.accentSoft,
        alignSelf: "flex-start",
      }}
    >
      <Text style={{ color, fontSize: 10, fontWeight: "700" }}>{children}</Text>
    </View>
  );
}

export function Divider({ inset }: { inset?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: theme.colors.border,
        marginVertical: inset ? 0 : 10,
        marginHorizontal: inset ? 16 : 0,
      }}
    />
  );
}

export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", marginBottom: 16, gap: 10 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontSize: 27, fontWeight: "800", letterSpacing: -0.8 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={{ color: theme.colors.muted, fontSize: 12, marginTop: 4, lineHeight: 17 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Fade and lift on mount. Small cost, big polish. */
export function FadeIn({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const lift = useRef(new Animated.Value(reduced ? 0 : 12)).current;

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      lift.setValue(0);
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 380, delay, useNativeDriver: true }),
      Animated.timing(lift, { toValue: 0, duration: 380, delay, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [delay, lift, opacity, reduced]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY: lift }] }]}>{children}</Animated.View>
  );
}

/** Pressable that scales down a touch, for cards and tiles. */
export function PressScale({
  children,
  onPress,
  style,
  testID,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) => {
    if (reduced) return;
    Animated.spring(scale, {
      toValue: to,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  };
  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => spring(0.975)}
        onPressOut={() => spring(1)}
        testID={testID}
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityLabel={accessibilityLabel}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export function themeInk(theme: Theme): string {
  return theme.colors.text;
}
