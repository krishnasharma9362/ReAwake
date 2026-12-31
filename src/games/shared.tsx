import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../theme";
import type { Difficulty } from "../types";

export interface GameProps {
  difficulty: Difficulty;
  target?: number;
  onSolved: () => void;
  /** Quiet the alarm while a mission needs the microphone. */
  pauseAlarm?: () => void;
  /** Put the alarm sound back after the microphone mission. */
  resumeAlarm?: () => void;
}

export function GameFrame({
  prompt,
  hint,
  children,
}: {
  prompt: string;
  hint?: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: theme.colors.text, fontSize: 21, fontWeight: "800", lineHeight: 28 }}>
        {prompt}
      </Text>
      {hint ? (
        <Text style={{ color: theme.colors.muted, fontSize: 13, marginTop: 6, marginBottom: 14 }}>
          {hint}
        </Text>
      ) : (
        <View style={{ height: 14 }} />
      )}
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/**
 * The answer box. It checks the answer by itself: there is no Check button.
 * A red border means the last try was wrong, and the user can keep editing.
 */
export function AnswerInput({
  value,
  onChange,
  onSubmit,
  placeholder,
  numeric,
  status = "idle",
  maxLength,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
  numeric?: boolean;
  status?: "idle" | "wrong" | "ok";
  maxLength?: number;
}) {
  const theme = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      onSubmitEditing={onSubmit}
      autoFocus
      placeholder={placeholder}
      placeholderTextColor={theme.colors.muted}
      maxLength={maxLength}
      keyboardType={numeric ? "number-pad" : "default"}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="done"
      accessibilityLabel="Answer"
      style={{
        backgroundColor: theme.colors.surfaceAlt,
        borderRadius: 16,
        borderWidth: status === "idle" ? StyleSheet.hairlineWidth : 2,
        borderColor:
          status === "ok"
            ? theme.colors.success
            : status === "wrong"
              ? theme.colors.danger
              : theme.colors.border,
        color: theme.colors.text,
        fontSize: 22,
        fontWeight: "700",
        paddingHorizontal: 16,
        paddingVertical: 14,
        textAlign: numeric ? "center" : "left",
      }}
    />
  );
}

export function DotRow({ total, done }: { total: number; done: number }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 6, justifyContent: "center", marginBottom: 18 }}>
      {Array.from({ length: total }).map((_, index) => (
        <View
          key={index}
          style={{
            width: index === done ? 22 : 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: index <= done ? theme.colors.accent : theme.colors.ringTrack,
          }}
        />
      ))}
    </View>
  );
}

export function Tile({
  label,
  onPress,
  active,
  size = 74,
  fontSize = 24,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  size?: number;
  fontSize?: number;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? theme.colors.accent : theme.colors.surfaceAlt,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: theme.colors.border,
        opacity: pressed ? 0.7 : 1,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <Text
        style={{
          color: active ? theme.colors.accentText : theme.colors.text,
          fontSize,
          fontWeight: "800",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function useGameColors() {
  const theme = useTheme();
  return {
    theme,
    padColors: ["#FF6B6B", "#4ECDC4", "#FFD166", "#A78BFA"],
  };
}
