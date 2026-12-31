import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme";
import { randomInt, shuffle } from "../lib/time";
import {
  digitMemoryCheck,
  digitMemoryLength,
  mathCheck,
  mathRounds,
  numberOrderCount,
  numberOrderPress,
  spellWordFits,
  textCheck,
} from "../lib/gameLogic";
import { AnswerInput, DotRow, GameFrame, Tile, type GameProps } from "./shared";

const PHRASES = [
  "i am awake and ready",
  "the sun is coming up",
  "time to start the day",
  "breakfast first then work",
  "i will not sleep again",
  "today is a good morning",
];

const WORDS: { word: string; clue: string }[] = [
  { word: "toast", clue: "Bread that pops from a slot." },
  { word: "sunrise", clue: "The sun comes up." },
  { word: "coffee", clue: "A hot morning drink." },
  { word: "pillow", clue: "You rest your head on it." },
  { word: "bicycle", clue: "Two wheels and pedals." },
  { word: "window", clue: "Light comes through it." },
  { word: "blanket", clue: "It keeps you warm in bed." },
  { word: "shower", clue: "Water falls on you here." },
  { word: "snooze", clue: "The button you must avoid." },
  { word: "morning", clue: "The start of the day." },
];

const SPELL_WORDS = [
  { word: "wake", emoji: "⏰" },
  { word: "bed", emoji: "🛏️" },
  { word: "sun", emoji: "☀️" },
  { word: "egg", emoji: "🥚" },
  { word: "cup", emoji: "☕" },
  { word: "shoe", emoji: "👟" },
  { word: "tooth", emoji: "🦷" },
  { word: "bread", emoji: "🍞" },
  { word: "brush", emoji: "🪥" },
  { word: "glass", emoji: "🥛" },
];

export function MathSprint({ difficulty, onSolved }: GameProps) {
  const total = mathRounds(difficulty);
  const [round, setRound] = useState(0);
  const [problem, setProblem] = useState(() => makeMath(difficulty));
  const [input, setInput] = useState("");
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  // The answer is checked the moment it is complete. There is no Check button.
  const accept = (next: string) => {
    const result = mathCheck(next, problem.answer);
    if (result === "correct") {
      setInput("");
      setWrong(false);
      if (round + 1 >= total) {
        if (solved.current) return;
        solved.current = true;
        onSolved();
        return;
      }
      setRound(round + 1);
      setProblem(makeMath(difficulty));
      return;
    }
    if (result === "wrong") setWrong(true);
  };

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "⌫"];

  const press = (key: string) => {
    if (solved.current) return;
    if (key === "C") {
      setInput("");
      setWrong(false);
      return;
    }
    if (key === "⌫") {
      setInput((current) => current.slice(0, -1));
      setWrong(false);
      return;
    }
    // A new digit after a wrong try starts that try again.
    const base = wrong ? "" : input;
    if (base.length >= 4) return;
    const next = `${base}${key}`;
    setInput(next);
    setWrong(false);
    accept(next);
  };

  return (
    <GameFrame prompt="Solve the sums" hint="Tap the answer. No calculator.">
      <DotRow total={total} done={round} />
      <Text
        style={{
          color: theme.colors.text,
          fontSize: 32,
          fontWeight: "800",
          textAlign: "center",
          marginTop: 4,
        }}
      >
        {problem.text} = ?
      </Text>
      <View
        style={{
          marginVertical: 8,
          paddingVertical: 8,
          borderRadius: 14,
          alignItems: "center",
          backgroundColor: theme.colors.surfaceAlt,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <Text
          style={{
            color: theme.colors.text,
            fontSize: 30,
            fontWeight: "900",
            fontVariant: ["tabular-nums"],
          }}
        >
          {input.length > 0 ? input : "?"}
        </Text>
      </View>
      {wrong ? (
        <Text style={styles.warn}>Not yet. Type the answer again.</Text>
      ) : (
        <Text style={styles.auto}>It checks itself when the answer is complete.</Text>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {keys.map((key) => (
          <Pressable
            key={key}
            onPress={() => press(key)}
            style={({ pressed }) => ({
              width: "31%",
              flexGrow: 1,
              paddingVertical: 10,
              borderRadius: 12,
              alignItems: "center",
              backgroundColor: pressed ? theme.colors.accent : theme.colors.surfaceAlt,
              borderWidth: 1,
              borderColor: theme.colors.border,
            })}
          >
            <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "800" }}>{key}</Text>
          </Pressable>
        ))}
      </View>
    </GameFrame>
  );
}

function makeMath(difficulty: number): { text: string; answer: number } {
  const max = difficulty === 1 ? 12 : difficulty === 2 ? 25 : 60;
  const plus = Math.random() > 0.35;
  const a = randomInt(3, max);
  const b = randomInt(2, max);
  if (plus) return { text: `${a} + ${b}`, answer: a + b };
  const high = Math.max(a, b);
  const low = Math.min(a, b);
  return { text: `${high} − ${low}`, answer: high - low };
}

export function TypingTest({ difficulty, onSolved }: GameProps) {
  const target = useMemo(() => PHRASES[randomInt(0, PHRASES.length - 1)], []);
  const [input, setInput] = useState("");
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  return (
    <GameFrame prompt="Type this line" hint="Spelling and spacing must match.">
      <View
        style={{
          backgroundColor: theme.colors.surfaceAlt,
          borderRadius: 16,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "700", lineHeight: 28 }}>
          {target}
        </Text>
      </View>
      {wrong ? <Text style={styles.warn}>Not the same. Read it again.</Text> : null}
      <AnswerInput
        value={input}
        status={wrong ? "wrong" : "idle"}
        maxLength={target.length}
        onChange={(value) => {
          if (solved.current) return;
          setInput(value);
          setWrong(false);
          const result = textCheck(value, target);
          if (result === "correct") {
            solved.current = true;
            onSolved();
          } else if (result === "wrong") setWrong(true);
        }}
        placeholder="Type here"
      />
      {wrong ? (
        <Text style={{ color: theme.colors.muted, fontSize: 11, textAlign: "center", marginTop: 8 }}>
          Fix the letters above, or clear the box and type the line again.
        </Text>
      ) : null}
    </GameFrame>
  );
}

export function WordScramble({ difficulty, onSolved }: GameProps) {
  const pick = useMemo(() => WORDS[randomInt(0, WORDS.length - 1)], []);
  const letters = useMemo(() => {
    // Never show the word already in order.
    for (let tryCount = 0; tryCount < 12; tryCount += 1) {
      const mixed = shuffle(pick.word.split(""));
      if (mixed.join("") !== pick.word) return mixed;
    }
    return [...pick.word.split("")].reverse();
  }, [pick.word]);
  const [input, setInput] = useState("");
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  return (
    <GameFrame prompt="Unscramble the word" hint={pick.clue}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {letters.map((letter, index) => (
          <View
            key={`${letter}-${index}`}
            style={{
              width: 44,
              height: 52,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.colors.surfaceAlt,
            }}
          >
            <Text style={{ color: theme.colors.text, fontSize: 24, fontWeight: "800" }}>
              {letter.toUpperCase()}
            </Text>
          </View>
        ))}
      </View>
      {wrong ? <Text style={styles.warn}>Wrong word. Keep going.</Text> : null}
      <AnswerInput
        value={input}
        status={wrong ? "wrong" : "idle"}
        maxLength={pick.word.length}
        onChange={(value) => {
          if (solved.current) return;
          setInput(value);
          setWrong(false);
          const result = textCheck(value, pick.word);
          if (result === "correct") {
            solved.current = true;
            onSolved();
          } else if (result === "wrong") setWrong(true);
        }}
        placeholder={`${pick.word.length} letters`}
      />
    </GameFrame>
  );
}

export function SpellIt({ difficulty, onSolved }: GameProps) {
  const pick = useMemo(() => {
    const pool = SPELL_WORDS.filter((item) => spellWordFits(item.word, difficulty));
    const list = pool.length > 0 ? pool : SPELL_WORDS;
    return list[randomInt(0, list.length - 1)];
  }, [difficulty]);
  const [input, setInput] = useState("");
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  return (
    <GameFrame prompt="Spell the word" hint={`${pick.word.length} letters. Look at the picture.`}>
      <Text style={{ fontSize: 72, textAlign: "center", marginVertical: 12 }}>{pick.emoji}</Text>
      {wrong ? <Text style={styles.warn}>Close. Try the spelling again.</Text> : null}
      <AnswerInput
        value={input}
        status={wrong ? "wrong" : "idle"}
        maxLength={pick.word.length}
        onChange={(value) => {
          if (solved.current) return;
          setInput(value);
          setWrong(false);
          const result = textCheck(value, pick.word);
          if (result === "correct") {
            solved.current = true;
            onSolved();
          } else if (result === "wrong") setWrong(true);
        }}
        placeholder="Spell it"
      />
      {difficulty === 3 ? (
        <Text style={{ color: theme.colors.muted, textAlign: "center", marginTop: 10 }}>
          Hint: starts with {pick.word[0].toUpperCase()}
        </Text>
      ) : null}
    </GameFrame>
  );
}

export function DigitMemory({ difficulty, onSolved }: GameProps) {
  const length = digitMemoryLength(difficulty);
  const code = useMemo(
    () => Array.from({ length }, () => randomInt(0, 9)).join(""),
    [length],
  );
  const [phase, setPhase] = useState<"show" | "ask">("show");
  const [input, setInput] = useState("");
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  // The digits hide on their own after a few seconds, as the rules say.
  useEffect(() => {
    if (phase !== "show") return;
    const timer = setTimeout(() => setPhase("ask"), 5000 + difficulty * 1000);
    return () => clearTimeout(timer);
  }, [phase, difficulty]);

  if (phase === "show") {
    return (
      <GameFrame prompt="Remember these digits" hint="Look, then the digits hide. Tap I have it to go faster.">
        <View style={{ alignItems: "center", marginTop: 20 }}>
          <Text style={{ color: theme.colors.text, fontSize: 46, fontWeight: "800", letterSpacing: 8 }}>
            {code}
          </Text>
          <View style={{ height: 24 }} />
          <Tile label="I have it" size={140} fontSize={18} onPress={() => setPhase("ask")} />
        </View>
      </GameFrame>
    );
  }

  return (
    <GameFrame prompt="Type the digits" hint="In the same order.">
      {wrong ? <Text style={styles.warn}>Not correct. Type them again.</Text> : null}
      <AnswerInput
        value={input}
        status={wrong ? "wrong" : "idle"}
        maxLength={code.length}
        onChange={(value) => {
          if (solved.current) return;
          const digits = value.replace(/[^0-9]/g, "");
          const result = digitMemoryCheck(digits, code);
          if (result === "correct") {
            setInput(digits);
            setWrong(false);
            solved.current = true;
            onSolved();
            return;
          }
          if (result === "wrong") {
            // A wrong full-length try clears the box, so the user can type
            // the digits again without backspacing a full row.
            setInput("");
            setWrong(true);
            return;
          }
          setInput(digits);
          setWrong(false);
        }}
        placeholder={code.replace(/./g, "•")}
        numeric
      />
      {wrong ? (
        <Text style={{ color: theme.colors.muted, fontSize: 11, textAlign: "center", marginTop: 8 }}>
          The box is clear. Type the digits again in the same order.
        </Text>
      ) : null}
    </GameFrame>
  );
}

const styles = StyleSheet.create({
  warn: { color: "#D8442F", fontWeight: "700", marginBottom: 10, textAlign: "center" },
  auto: { color: "#7C7189", fontWeight: "600", marginBottom: 10, textAlign: "center", fontSize: 11 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" },
});

export function NumberOrder({ difficulty, onSolved }: GameProps) {
  const count = numberOrderCount(difficulty);
  const [remaining, setRemaining] = useState(() =>
    shuffle(Array.from({ length: count }, (_, index) => index + 1)),
  );
  const [next, setNext] = useState(1);
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  const press = (value: number) => {
    if (solved.current) return;
    const result = numberOrderPress(next, count, value);
    if (result.result === "solved") {
      solved.current = true;
      onSolved();
      return;
    }
    if (result.result === "wrong") {
      setWrong(true);
      setNext(1);
      setRemaining((current) => shuffle(current));
      return;
    }
    setNext(result.next);
    setWrong(false);
  };

  return (
    <GameFrame prompt={`Tap 1 to ${count} in order`} hint="A wrong tap starts you from 1.">
      {wrong ? <Text style={styles.warn}>Wrong tap. Back to 1.</Text> : null}
      <View style={styles.grid}>
        {remaining.map((value) => (
          <Tile
            key={value}
            label={String(value)}
            onPress={() => press(value)}
            size={count > 9 ? 68 : 76}
            fontSize={count > 9 ? 22 : 24}
            active={value < next}
          />
        ))}
      </View>
      <Text style={{ color: theme.colors.muted, textAlign: "center" }}>Next: {next}</Text>
    </GameFrame>
  );
}
