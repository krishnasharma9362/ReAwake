import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Text, View } from "react-native";
import { useTheme, type Theme } from "../theme";
import type { MissionId } from "../types";

const STEP_MS = 800;

/**
 * Short looping demo of a mission. It plays on its own, so the user sees how
 * the game works before adding it to an alarm.
 */
export function MissionPreview({ id }: { id: MissionId }) {
  const theme = useTheme();
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    const timer = setInterval(() => setStep((value) => (value + 1) % 6), STEP_MS);
    return () => clearInterval(timer);
  }, [id]);

  return (
    <View
      style={{
        height: 158,
        borderRadius: 18,
        backgroundColor: theme.colors.bgAlt,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        padding: 12,
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: 190,
          height: 190,
          borderRadius: 95,
          backgroundColor: theme.colors.glow,
          top: -120,
          right: -70,
          opacity: 0.5,
        }}
      />
      <Demo id={id} step={step} theme={theme} />
      <Text
        style={{
          position: "absolute",
          bottom: 7,
          right: 11,
          color: theme.colors.muted,
          fontSize: 8,
          letterSpacing: 1.4,
          fontWeight: "800",
        }}
      >
        DEMO · LOOPS
      </Text>
    </View>
  );
}

function Demo({ id, step, theme }: { id: MissionId; step: number; theme: Theme }) {
  // One shared sway value, so every animated demo keeps the same rhythm.
  const tilt = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tilt, { toValue: 1, duration: 150, useNativeDriver: true, easing: Easing.linear }),
        Animated.timing(tilt, { toValue: -1, duration: 150, useNativeDriver: true, easing: Easing.linear }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [tilt]);

  switch (id) {
    case "math": {
      const done = step % 4 === 3;
      const typed = ["7", "7 +", "7 + 5"][step % 4] ?? "7 + 5";
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <Text style={big(theme)}>{done ? "12 ✓" : "7 + 5 = ?"}</Text>
          <View style={pill(theme, done)}>
            <Text style={{ color: done ? theme.colors.accent : theme.colors.textSoft, fontSize: 13, fontWeight: "800" }}>
              {done ? "Correct. One more." : `Answer: ${typed}`}
            </Text>
          </View>
        </View>
      );
    }
    case "memoryGrid":
    case "numberOrder":
    case "oddOneOut": {
      const lit = [4, 0, 8, 2, 6, 4][step];
      return (
        <View style={{ gap: 6 }}>
          {[0, 1, 2].map((row) => (
            <View key={row} style={{ flexDirection: "row", gap: 6 }}>
              {[0, 1, 2].map((col) => {
                const index = row * 3 + col;
                const on = index === lit;
                const odd = id === "oddOneOut" && index === 4;
                return (
                  <View
                    key={col}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 9,
                      backgroundColor: on ? theme.colors.accent : theme.colors.surface,
                      borderWidth: 1,
                      borderColor: on ? theme.colors.accent : theme.colors.border,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {id === "numberOrder" ? (
                      <Text
                        style={{
                          color: on ? theme.colors.accentText : theme.colors.textSoft,
                          fontSize: 12,
                          fontWeight: "800",
                        }}
                      >
                        {index + 1}
                      </Text>
                    ) : odd ? (
                      <Text style={{ fontSize: 12 }}>◧</Text>
                    ) : id === "oddOneOut" ? (
                      <Text style={{ fontSize: 12, opacity: 0.5 }}>◨</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      );
    }
    case "shake": {
      const rotate = tilt.interpolate({ inputRange: [-1, 1], outputRange: ["-11deg", "11deg"] });
      const count = [4, 8, 11, 15, 18, 20][step];
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <Animated.View
            style={{
              width: 44,
              height: 68,
              borderRadius: 11,
              borderWidth: 2,
              borderColor: theme.colors.accent,
              transform: [{ rotate }],
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 14 }}>📳</Text>
          </Animated.View>
          <Bar theme={theme} value={count / 20} />
          <Text style={small(theme)}>{count} / 20 shakes</Text>
        </View>
      );
    }
    case "walk": {
      const count = [2, 6, 11, 16, 21, 28][step];
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 34 }}>{count > 12 ? "🏃" : "🚶"}</Text>
          <Bar theme={theme} value={count / 28} />
          <Text style={small(theme)}>{count} steps · keep walking</Text>
        </View>
      );
    }
    case "scream": {
      const level = [0.12, 0.28, 0.52, 0.78, 0.94, 1][step];
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 34 }}>{level > 0.6 ? "🗣️" : "📣"}</Text>
          <Bar theme={theme} value={level} />
          <Text style={small(theme)}>{level > 0.9 ? "Loud enough!" : "Shout until the bar fills"}</Text>
        </View>
      );
    }
    case "tapFrenzy": {
      const count = [3, 8, 14, 19, 25, 30][step];
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <View
            style={{
              width: 82,
              height: 82,
              borderRadius: 41,
              borderWidth: 8,
              borderColor: theme.colors.surfaceAlt,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                position: "absolute",
                width: 82,
                height: 82,
                borderRadius: 41,
                borderWidth: 8,
                borderColor: theme.colors.accent,
                opacity: 0.25 + (count / 30) * 0.75,
              }}
            />
            <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900" }}>{count}</Text>
          </View>
          <Text style={small(theme)}>Tap fast · 30 to stop</Text>
        </View>
      );
    }
    case "typing": {
      const target = "I AM AWAKE";
      const shown = target.slice(0, Math.min(target.length, step * 2));
      return (
        <View style={{ alignItems: "center", gap: 10, width: "100%" }}>
          <Text style={{ color: theme.colors.muted, fontSize: 10, letterSpacing: 1.6, fontWeight: "800" }}>
            TYPE THIS LINE
          </Text>
          <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900", letterSpacing: 1 }}>
            {target}
          </Text>
          <View style={pill(theme, false)}>
            <Text style={{ color: theme.colors.accent, fontSize: 14, fontWeight: "800", letterSpacing: 1 }}>
              {shown || "›"}
            </Text>
          </View>
        </View>
      );
    }
    case "patternRecall": {
      const colors = ["#FF8A80", "#8AB4FF", "#9CF29C", "#FFD37A"];
      return (
        <View style={{ alignItems: "center", gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {colors.map((color, index) => {
              const on = index === step % 4;
              return (
                <View
                  key={color}
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    backgroundColor: color,
                    opacity: on ? 1 : 0.28,
                    borderWidth: on ? 2 : 0,
                    borderColor: theme.colors.text,
                  }}
                />
              );
            })}
          </View>
          <Text style={small(theme)}>Watch, then repeat the order</Text>
        </View>
      );
    }
    case "reaction": {
      const go = step >= 3;
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <View
            style={{
              width: 86,
              height: 86,
              borderRadius: 24,
              backgroundColor: go ? theme.colors.success : theme.colors.danger,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "#fff", fontSize: 15, fontWeight: "900" }}>{go ? "TAP!" : "WAIT"}</Text>
          </View>
          <Text style={small(theme)}>{go ? "Fast tap wins" : "Hold still. Do not tap"}</Text>
        </View>
      );
    }
    case "scramble": {
      const word = ["MORINGN", "MONGIRN", "MORNING", "MORNING", "MORNING", "MORNING"][step];
      const solved = step >= 2;
      return (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.colors.text, fontSize: 22, fontWeight: "900", letterSpacing: 4 }}>
            {word}
          </Text>
          <View style={pill(theme, solved)}>
            <Text style={{ color: solved ? theme.colors.accent : theme.colors.textSoft, fontSize: 12, fontWeight: "800" }}>
              {solved ? "Right. Nice." : "Hint: it starts with M"}
            </Text>
          </View>
        </View>
      );
    }
    case "emojiPairs":
    case "cardPairs": {
      const faces = ["🌙", "☀️", "🌙", "☀️"];
      const open = step % 4;
      return (
        <View style={{ gap: 6 }}>
          {[0, 1].map((row) => (
            <View key={row} style={{ flexDirection: "row", gap: 6 }}>
              {[0, 1].map((col) => {
                const index = row * 2 + col;
                const shown = step >= 2 || index === open;
                return (
                  <View
                    key={col}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      backgroundColor: shown ? theme.colors.accentSoft : theme.colors.surface,
                      borderWidth: 1,
                      borderColor: shown ? theme.colors.accent : theme.colors.border,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 16 }}>{shown ? faces[index] : "•"}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      );
    }
    case "colorTrap":
      return (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text
            style={{
              fontSize: 26,
              fontWeight: "900",
              letterSpacing: 2,
              color: step % 2 === 0 ? theme.colors.danger : theme.colors.accentAlt,
            }}
          >
            BLUE
          </Text>
          <Text style={small(theme)}>Tap the ink colour, not the word</Text>
        </View>
      );
    case "digitMemory": {
      const hidden = step === 2 || step === 3;
      return (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ color: theme.colors.muted, fontSize: 10, letterSpacing: 1.6, fontWeight: "800" }}>
            {hidden ? "NOW TYPE IT" : "REMEMBER THE DIGITS"}
          </Text>
          <Text
            style={{
              color: hidden ? theme.colors.accent : theme.colors.text,
              fontSize: 26,
              fontWeight: "900",
              letterSpacing: 6,
            }}
          >
            {hidden ? (step === 3 ? "4821 ◂" : "· · · ·") : "4821"}
          </Text>
        </View>
      );
    }
    case "spellIt": {
      const word = "SUNRISE";
      const shown = word.slice(0, Math.min(word.length, step + 1));
      return (
        <View style={{ alignItems: "center", gap: 10 }}>
          <Text style={{ fontSize: 30 }}>🌅</Text>
          <Text style={{ color: theme.colors.text, fontSize: 18, fontWeight: "900", letterSpacing: 3 }}>
            {shown.padEnd(word.length, "·")}
          </Text>
          <Text style={small(theme)}>Spell the picture word</Text>
        </View>
      );
    }
    default:
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 30 }}>🎯</Text>
          <Text style={small(theme)}>Finish the mission to stop the alarm</Text>
        </View>
      );
  }
}

function Bar({ theme, value }: { theme: Theme; value: number }) {
  return (
    <View
      style={{
        width: 120,
        height: 7,
        borderRadius: 999,
        backgroundColor: theme.colors.surfaceAlt,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.round(value * 100)}%`,
          height: 7,
          borderRadius: 999,
          backgroundColor: theme.colors.accent,
        }}
      />
    </View>
  );
}

function big(theme: Theme) {
  return { color: theme.colors.text, fontSize: 28, fontWeight: "900" as const, letterSpacing: -0.5 };
}

function small(theme: Theme) {
  return { color: theme.colors.muted, fontSize: 11, fontWeight: "600" as const };
}

function pill(theme: Theme, on: boolean) {
  return {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: on ? theme.colors.accentSoft : theme.colors.surface,
    borderWidth: 1,
    borderColor: on ? theme.colors.accent : theme.colors.border,
  };
}
