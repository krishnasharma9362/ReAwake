import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";
import { quoteById, quotesMatch } from "../lib/quotes";
import { startSound } from "../lib/sound";
import { successFeedback } from "../lib/feedback";
import type { WakeCheck } from "../types";

/**
 * Wake-up Check. The sound rings and loops until the user types the full
 * quote correctly. There is no timer that can end the check early and no
 * hidden button that can close it. The native alarm service owns the sound
 * when the ring came from Android; the JS player loops in other builds.
 */
export function WakeCheckOverlay({
  check,
  haptics,
  native,
  onAwake,
}: {
  check: WakeCheck;
  haptics?: boolean;
  native?: boolean;
  onAwake: () => void;
}) {
  const quote = useMemo(() => quoteById(check.ring.wakeQuote), [check.ring.wakeQuote]);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState(false);
  const [passed, setPassed] = useState(false);
  const doneRef = useRef(false);

  // The check sound is the real alarm sound, looped. It stops only when the
  // line is correct. A native ring already loops in AlarmService.
  useEffect(() => {
    if (native) return;
    void startSound(check.ring.sound, false, true);
  }, [check.ring.sound, native]);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    successFeedback(haptics ?? true);
    setPassed(true);
    // A short positive beat, then the check closes on its own.
    setTimeout(onAwake, 750);
  };

  const checkText = (text: string) => {
    setTyped(text);
    if (doneRef.current) return;
    if (quotesMatch(text, quote.text)) {
      finish();
      return;
    }
    // A wrong answer only shows a hint after the user typed a full-looking line.
    setError(text.trim().split(/\s+/).length >= quote.text.split(/\s+/).length);
  };

  return (
    <Modal visible animationType="fade" transparent={false} onRequestClose={() => undefined}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "#0A0610" }]}>
        <SafeAreaView style={{ flex: 1, justifyContent: "center", padding: 24 }}>
          <Text style={{ color: "#E3B368", fontSize: 11, letterSpacing: 2, fontWeight: "800" }}>
            WAKE-UP CHECK
          </Text>
          <Text style={{ color: "#FBF4EA", fontSize: 22, fontWeight: "900", marginTop: 4 }}>
            Type the line to stop the sound
          </Text>
          <Text style={{ color: "#C9B8D6", fontSize: 12, marginTop: 4 }}>
            The sound stays on until every word matches.
          </Text>

          <View
            style={{
              backgroundColor: "rgba(227,179,104,0.12)",
              borderWidth: 1,
              borderColor: passed ? "#6FE8D2" : "rgba(227,179,104,0.45)",
              borderRadius: 16,
              padding: 16,
              marginTop: 18,
            }}
          >
            <Text style={{ color: "#FBF4EA", fontSize: 19, fontWeight: "800", lineHeight: 27 }}>
              “{quote.text}”
            </Text>
          </View>

          <View style={{ marginTop: 10, minHeight: 30 }}>
            <Text style={{ color: "#C9B8D6", fontSize: 11, letterSpacing: 1, fontWeight: "700", marginBottom: 4 }}>
              WHAT YOU TYPED
            </Text>
            <Text style={{ fontSize: 16, lineHeight: 22 }}>
              {typed.length === 0 ? (
                <Text style={{ color: "rgba(251,244,234,0.35)" }}>Start typing the line above…</Text>
              ) : (
                typed.split("").map((ch, i) => {
                  const expected = quote.text[i];
                  const ok = expected !== undefined && ch === expected;
                  return (
                    <Text key={i} style={{ color: ok ? "#6FE8D2" : "#FF7B85", fontWeight: ok ? "600" : "800" }}>
                      {ch}
                    </Text>
                  );
                })
              )}
            </Text>
          </View>

          <TextInput
            value={typed}
            onChangeText={checkText}
            editable={!passed}
            placeholder="Type the full line here"
            placeholderTextColor="rgba(251,244,234,0.35)"
            multiline
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            testID="wake-check-input"
            style={{
              marginTop: 14,
              minHeight: 76,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: passed ? "#6FE8D2" : error ? "#FF7B85" : "rgba(251,244,234,0.2)",
              backgroundColor: "rgba(251,244,234,0.06)",
              color: "#FBF4EA",
              padding: 14,
              fontSize: 16,
              lineHeight: 22,
            }}
          />

          <View style={{ minHeight: 22, marginTop: 8 }}>
            {passed ? (
              <Text style={{ color: "#6FE8D2", fontSize: 12, fontWeight: "800" }}>
                Correct. Good morning.
              </Text>
            ) : error ? (
              <Text style={{ color: "#FF7B85", fontSize: 12 }}>
                Not the same line yet. Check the words and try again. A partial line never passes.
              </Text>
            ) : null}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
