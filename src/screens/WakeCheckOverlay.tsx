import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";

export function WakeCheckOverlay({
  visible,
  check,
  onPass,
  onExpired,
}: {
  visible: boolean;
  check: { quote: { text: string; author: string } };
  onPass: () => void;
  onExpired: () => void;
}) {
  const theme = useTheme();
  const [typed, setTyped] = useState("");
  const [left, setLeft] = useState(60);
  const [passed, setPassed] = useState(false);
  const [error, setError] = useState(false);
  const doneRef = useRef(false);
  const { quote } = check;

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const target = normalize(quote.text);

  const checkText = (value: string) => {
    setTyped(value);
    const n = normalize(value);
    if (n.length >= target.length && n === target) {
      setPassed(true);
      setError(false);
      if (!doneRef.current) {
        doneRef.current = true;
        onPass();
      }
    } else if (value.length > 8 && !target.startsWith(n)) {
      setError(true);
    } else {
      setError(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    setTyped("");
    setLeft(60);
    setPassed(false);
    setError(false);
    doneRef.current = false;
    const timer = setInterval(() => {
      setLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!doneRef.current) {
            doneRef.current = true;
            onExpired();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [visible, onExpired]);

  const progress = Math.max(0, Math.min(1, 1 - left / 60));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => undefined}>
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
