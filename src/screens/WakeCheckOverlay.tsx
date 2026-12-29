import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";
import { quoteById, quotesMatch } from "../lib/quotes";
import { startSound, stopSound } from "../lib/sound";
import { successFeedback } from "../lib/feedback";
import type { WakeCheck } from "../types";

const CHECK_SECONDS = 120;

export function WakeCheckOverlay({
  check,
  haptics,
  onAwake,
  onExpired,
}: {
  check: WakeCheck;
  haptics?: boolean;
  onAwake: () => void;
  onExpired: () => void;
}) {
  const quote = useMemo(() => quoteById(check.ring.wakeQuote), [check.ring.wakeQuote]);
  const [end] = useState(() => Date.now() + CHECK_SECONDS * 1000);
  const [left, setLeft] = useState(CHECK_SECONDS);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState(false);
  const [passed, setPassed] = useState(false);
  const doneRef = useRef(false);

  // The check sound is the real alarm sound, so a user who fell asleep hears it
  // again at once. It stops the moment the line is correct.
  useEffect(() => {
    void startSound(check.ring.sound, false, true);
    return () => stopSound();
  }, [check.ring.sound]);

  useEffect(() => {
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds <= 0 && !doneRef.current) {
        doneRef.current = true;
        stopSound();
        onExpired();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [end, onExpired]);

  const progress = Math.max(0, Math.min(1, left / CHECK_SECONDS));

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    stopSound();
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
            placeholder="Type"
            placeholderTextColor="rgba(251,244,234,0.35)"
            multiline
            autoFocus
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
            {passed ? (null) : error ? (
              <Text style={{ color: "#FF7B85", fontSize: 12 }}>
                Not the same line yet. Check the words and try again. A partial line never passes.
              </Text>
            ) : null}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", marginTop: 8, gap: 14 }}>
            <Text style={{ color: "#FBF4EA", fontSize: 26, fontWeight: "900" }}>{left}</Text>
            <View
              style={{
                flex: 1,
                height: 8,
                borderRadius: 4,
                backgroundColor: "rgba(251,244,234,0.15)",
                overflow: "hidden",
              }}
            >
              <View style={{ width: `${progress * 100}%`, height: 8, backgroundColor: "#E3B368" }} />
            </View>
            <Text style={{ color: "#C9B8D6", fontSize: 10, letterSpacing: 1.5 }}>SECONDS</Text>
          </View>

          

          <Pressable
            onPress={() => {
              if (doneRef.current) return;
              doneRef.current = true;
              stopSound();
              onExpired();
            }}
            style={{ marginTop: 10, padding: 12 }}
          >
            
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
