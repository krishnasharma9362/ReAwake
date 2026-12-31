import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme";
import { randomInt, shuffle } from "../lib/time";
import {
  MEMORY_ROUNDS,
  colorTrapRounds,
  memoryLength,
  memoryPress,
  oddOneOutRounds,
  oddOneOutSize,
  pairCount,
  pairPress,
  reactionWins,
} from "../lib/gameLogic";
import { GameFrame, Tile, type GameProps } from "./shared";

const styles = StyleSheet.create({
  warn: { color: "#D8442F", fontWeight: "700", marginBottom: 10, textAlign: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" },
});

const PAD_HEX = ["#E4572E", "#17A398", "#E9C46A", "#7D6BEA"];
const PAD_NAMES = ["Red", "Green", "Gold", "Violet"];

/* ---------- Light grid: repeat a lit pattern for three rounds ---------- */

function makeGridSequence(difficulty: number, round: number): number[] {
  return Array.from({ length: memoryLength(difficulty as 1 | 2 | 3, round) }, () => randomInt(0, 8));
}

export function MemoryGrid({ difficulty, onSolved }: GameProps) {
  const [round, setRound] = useState(0);
  const [sequence, setSequence] = useState<number[]>(() => makeGridSequence(difficulty, 0));
  const [lit, setLit] = useState<number | null>(null);
  const [phase, setPhase] = useState<"show" | "play">("show");
  const [entered, setEntered] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const [replaying, setReplaying] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const solved = useRef(false);

  // Play the pattern from the start. Every failed try calls this again, so
  // the lights always show the pattern before the user must repeat it. After
  // two misses the replay is slower, to give more time to learn the order.
  const playback = (slow: boolean) => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase("show");
    setLit(null);
    setEntered([]);
    const step = slow ? 950 : 650;
    const hold = slow ? 650 : 450;
    sequence.forEach((cell, index) => {
      timers.current.push(
        setTimeout(() => setLit(cell), 450 + index * step),
        setTimeout(() => setLit(null), 450 + index * step + hold),
      );
    });
    timers.current.push(
      setTimeout(() => {
        setReplaying(false);
        setPhase("play");
      }, 700 + sequence.length * step),
    );
  };

  useEffect(() => {
    playback(false);
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequence]);

  const press = (cell: number) => {
    if (phase !== "play" || solved.current) return;
    const result = memoryPress(sequence, entered, cell);
    if (result.result === "miss") {
      const nextMisses = misses + 1;
      setMisses(nextMisses);
      setReplaying(true);
      playback(nextMisses >= 2);
      return;
    }
    setEntered(result.next);
    if (result.result === "round_done") {
      if (round + 1 >= MEMORY_ROUNDS) {
        solved.current = true;
        onSolved();
        return;
      }
      const nextRound = round + 1;
      setRound(nextRound);
      setSequence(makeGridSequence(difficulty, nextRound));
    }
  };

  const theme = useTheme();

  return (
    <GameFrame
      prompt={phase === "show" ? "Watch the lights" : "Tap the pattern again"}
      hint={
        phase === "show"
          ? `Round ${round + 1} of ${MEMORY_ROUNDS}. ${sequence.length} tiles light up in order.`
          : replaying || misses >= 2
            ? `${sequence.length} tiles. The pattern just played again. Tap each tile in the same order.`
            : `${sequence.length} tiles light up in order.`
      }
    >
      <Text style={{ color: theme.colors.muted, fontSize: 11, textAlign: "center", marginBottom: 8 }}>
        Round {round + 1} of {MEMORY_ROUNDS}
      </Text>
      {misses > 0 && phase === "play" ? (
        <Text style={styles.warn}>Not the right tile. Watch the lights again and retry.</Text>
      ) : null}
      <View style={styles.grid}>
        {Array.from({ length: 9 }).map((_, cell) => (
          <Pressable
            key={cell}
            onPress={() => press(cell)}
            style={{
              width: 82,
              height: 82,
              borderRadius: 18,
              backgroundColor: lit === cell ? theme.colors.accent : theme.colors.surfaceAlt,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: theme.colors.border,
            }}
          />
        ))}
      </View>
      {phase === "play" && misses > 0 ? (
        <Pressable onPress={() => playback(misses >= 2)} style={{ marginTop: 14, alignSelf: "center" }}>
          <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "800" }}>
            Show the pattern again
          </Text>
        </Pressable>
      ) : null}
    </GameFrame>
  );
}

/* ---------- Colour echo: Simon with three growing rounds ---------- */

function makePadSequence(length: number): number[] {
  return Array.from({ length }, () => randomInt(0, 3));
}

export function PatternRecall({ difficulty, onSolved }: GameProps) {
  const [round, setRound] = useState(0);
  const [sequence, setSequence] = useState<number[]>(() => makePadSequence(memoryLength(difficulty, 0)));
  const [phase, setPhase] = useState<"show" | "play">("show");
  const [lit, setLit] = useState<number | null>(null);
  const [entered, setEntered] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const solved = useRef(false);

  const playback = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase("show");
    setEntered([]);
    setLit(null);
    sequence.forEach((pad, index) => {
      timers.current.push(
        setTimeout(() => setLit(pad), 450 + index * 600),
        setTimeout(() => setLit(null), 800 + index * 600),
      );
    });
    timers.current.push(setTimeout(() => setPhase("play"), 900 + sequence.length * 600));
  };

  useEffect(() => {
    playback();
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sequence]);

  const press = (pad: number) => {
    if (phase !== "play" || solved.current) return;
    const result = memoryPress(sequence, entered, pad);
    if (result.result === "miss") {
      setMisses((value) => value + 1);
      playback();
      return;
    }
    setEntered(result.next);
    if (result.result === "round_done") {
      if (round + 1 >= MEMORY_ROUNDS) {
        solved.current = true;
        onSolved();
        return;
      }
      const nextRound = round + 1;
      setRound(nextRound);
      setSequence(makePadSequence(memoryLength(difficulty, nextRound)));
    }
  };

  const theme = useTheme();

  return (
    <GameFrame
      prompt={phase === "show" ? "Watch the colours" : "Echo the colours"}
      hint={`Round ${round + 1} of ${MEMORY_ROUNDS}. ${sequence.length} colours, in order.`}
    >
      {misses > 0 && phase === "play" ? (
        <Text style={styles.warn}>Wrong colour. Watch the pattern again.</Text>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
        {PAD_HEX.map((color, pad) => (
          <Pressable
            key={color}
            onPress={() => press(pad)}
            style={{
              width: 140,
              height: 110,
              borderRadius: 20,
              backgroundColor: color,
              opacity: lit === pad ? 1 : 0.55,
              borderWidth: lit === pad ? 4 : 0,
              borderColor: theme.colors.accentText,
            }}
          />
        ))}
      </View>
    </GameFrame>
  );
}

/* ---------- Colour trap: Stroop ---------- */

export function ColorTrap({ difficulty, onSolved }: GameProps) {
  const total = colorTrapRounds(difficulty);
  const [round, setRound] = useState(0);
  const [trap, setTrap] = useState(() => makeTrap());
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  const answer = (index: number) => {
    if (solved.current) return;
    if (index === trap.ink) {
      if (round + 1 >= total) {
        solved.current = true;
        onSolved();
        return;
      }
      setRound(round + 1);
      setTrap(makeTrap());
      setWrong(false);
    } else {
      setWrong(true);
    }
  };

  return (
    <GameFrame prompt="Pick the ink colour" hint="Not the word. The colour it is printed in.">
      <Text
        style={{
          color: PAD_HEX[trap.ink],
          fontSize: 54,
          fontWeight: "900",
          textAlign: "center",
          marginVertical: 24,
          letterSpacing: 2,
        }}
      >
        {PAD_NAMES[trap.word].toUpperCase()}
      </Text>
      {wrong ? <Text style={styles.warn}>That was the word, not the ink.</Text> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
        {PAD_NAMES.map((name, index) => (
          <Tile key={name} label={name} onPress={() => answer(index)} size={100} fontSize={15} />
        ))}
      </View>
      <Text style={{ color: theme.colors.muted, textAlign: "center", marginTop: 14 }}>
        Round {round + 1} of {total}
      </Text>
    </GameFrame>
  );
}

function makeTrap(): { word: number; ink: number } {
  const word = randomInt(0, 3);
  let ink = randomInt(0, 3);
  while (ink === word) ink = randomInt(0, 3);
  return { word, ink };
}

/* ---------- Emoji pairs: every pair, count by difficulty ---------- */

const EMOJI = ["🐶", "🐱", "🦊", "🐼", "🐸", "🦉", "🐨", "🦄", "🐙", "🐝"];

function pairBoard(faces: string[], count: number): string[] {
  return shuffle([...faces.slice(0, count), ...faces.slice(0, count)]);
}

export function EmojiPairs({ difficulty, onSolved }: GameProps) {
  const count = pairCount(difficulty);
  const [cells, setCells] = useState<string[]>(() => pairBoard(shuffle(EMOJI), count));
  const [open, setOpen] = useState<number[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  // A wrong pair turns back over after a moment, then the board is ready.
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => {
      setOpen([]);
      setBusy(false);
    }, 700);
    return () => clearTimeout(timer);
  }, [busy]);

  const press = (index: number) => {
    if (solved.current) return;
    const result = pairPress({ open, done }, index, cells, busy);
    if (result.result === "ignore") return;
    setWrong(false);
    if (result.result === "first") {
      setOpen(result.state.open);
      return;
    }
    if (result.result === "miss") {
      setOpen(result.state.open);
      setWrong(true);
      setBusy(true);
      return;
    }
    setOpen([]);
    setDone(result.state.done);
    if (result.result === "solved") {
      solved.current = true;
      onSolved();
    }
  };

  const reset = () => {
    if (solved.current) return;
    setCells(pairBoard(shuffle(EMOJI), count));
    setOpen([]);
    setDone([]);
    setWrong(false);
    setBusy(false);
  };

  return (
    <GameFrame
      prompt="Find every matching pair"
      hint={`${count} pairs on the board. Turn over two tiles at a time.`}
    >
      {wrong ? <Text style={styles.warn}>Those do not match. Try again.</Text> : null}
      <View style={styles.grid}>
        {cells.map((emoji, index) => {
          const visible = open.includes(index) || done.includes(index);
          return (
            <Tile
              key={`${emoji}-${index}`}
              label={visible ? emoji : "?"}
              size={74}
              fontSize={visible ? 30 : 22}
              active={done.includes(index)}
              onPress={() => press(index)}
            />
          );
        })}
      </View>
      <Text style={{ color: theme.colors.muted, textAlign: "center", marginTop: 12 }}>
        {done.length / 2} of {count} pairs found
      </Text>
      <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 12 }}>
        <Tile label="🔀 New board" size={160} fontSize={14} onPress={reset} />
      </View>
    </GameFrame>
  );
}

/* ---------- Odd one out ---------- */

export function OddOneOut({ difficulty, onSolved }: GameProps) {
  const rounds = oddOneOutRounds(difficulty);
  const [round, setRound] = useState(0);
  const [board, setBoard] = useState(() => buildOdd(difficulty));
  const [wrong, setWrong] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  const press = (index: number) => {
    if (solved.current) return;
    if (index === board.odd) {
      if (round + 1 >= rounds) {
        solved.current = true;
        onSolved();
        return;
      }
      setRound(round + 1);
      setBoard(buildOdd(difficulty));
      setWrong(false);
    } else {
      setWrong(true);
    }
  };

  return (
    <GameFrame prompt="Tap the odd tile" hint="One tile is not like the others.">
      {wrong ? <Text style={styles.warn}>No. Look closely.</Text> : null}
      <View style={styles.grid}>
        {board.cells.map((label, index) => (
          <Tile
            key={index}
            label={label}
            size={board.cells.length > 12 ? 60 : 68}
            fontSize={board.cells.length > 12 ? 22 : 26}
            onPress={() => press(index)}
          />
        ))}
      </View>
      <Text style={{ color: theme.colors.muted, textAlign: "center", marginTop: 12 }}>
        Round {round + 1} of {rounds}
      </Text>
    </GameFrame>
  );
}

function buildOdd(difficulty: 1 | 2 | 3): { cells: string[]; odd: number } {
  const groups = [
    ["🌞", "🌝"],
    ["🍎", "🍏"],
    ["🐶", "🐕"],
    ["☕", "🥤"],
  ];
  const pair = groups[randomInt(0, groups.length - 1)];
  const size = oddOneOutSize(difficulty);
  const odd = randomInt(0, size - 1);
  const cells = Array.from({ length: size }, (_, index) =>
    index === odd ? pair[1] : pair[0],
  );
  return { cells, odd };
}

/* ---------- Card pairs: every pair, count by difficulty ---------- */

const CARD_FACES = ["🌙", "☀️", "🌵", "🐚", "🍑", "🪁"];

export function CardPairs({ difficulty, onSolved }: GameProps) {
  const count = pairCount(difficulty);
  const [cards, setCards] = useState<string[]>(() => pairBoard(shuffle(CARD_FACES), count));
  const [open, setOpen] = useState<number[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const solved = useRef(false);
  const theme = useTheme();

  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => {
      setOpen([]);
      setBusy(false);
    }, 700);
    return () => clearTimeout(timer);
  }, [busy]);

  const flip = (index: number) => {
    if (solved.current) return;
    const result = pairPress({ open, done }, index, cards, busy);
    if (result.result === "ignore") return;
    if (result.result === "first") {
      setOpen(result.state.open);
      return;
    }
    if (result.result === "miss") {
      setOpen(result.state.open);
      setBusy(true);
      return;
    }
    setOpen([]);
    setDone(result.state.done);
    if (result.result === "solved") {
      solved.current = true;
      onSolved();
    }
  };

  return (
    <GameFrame prompt="Match the cards" hint={`Find all ${count} pairs.`}>
      <View style={styles.grid}>
        {cards.map((face, index) => {
          const visible = open.includes(index) || done.includes(index);
          return (
            <Pressable
              key={index}
              onPress={() => flip(index)}
              style={{
                width: 74,
                height: 92,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: visible ? theme.colors.surfaceAlt : theme.colors.accent,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: theme.colors.border,
              }}
            >
              <Text style={{ fontSize: visible ? 30 : 18, color: visible ? theme.colors.text : theme.colors.accentText }}>
                {visible ? face : "?"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: theme.colors.muted, textAlign: "center", marginTop: 12 }}>
        {done.length / 2} of {count} pairs found
      </Text>
    </GameFrame>
  );
}

/* ---------- Reaction ---------- */

export function ReactionTap({ difficulty, onSolved }: GameProps) {
  const wins = reactionWins(difficulty);
  const [count, setCount] = useState(0);
  const [state, setState] = useState<"wait" | "go" | "early">("wait");
  const [startedAt, setStartedAt] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const solved = useRef(false);
  const theme = useTheme();

  const arm = () => {
    setState("wait");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setStartedAt(Date.now());
      setState("go");
    }, randomInt(1500, 4000));
  };

  useEffect(() => {
    arm();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const press = () => {
    if (solved.current) return;
    if (state === "wait") {
      if (timer.current) clearTimeout(timer.current);
      setState("early");
      return;
    }
    if (state === "early") {
      arm();
      return;
    }
    if (state === "go") {
      const ms = Date.now() - startedAt;
      setBest((current) => (current === null ? ms : Math.min(current, ms)));
      if (count + 1 >= wins) {
        solved.current = true;
        onSolved();
        return;
      }
      setCount(count + 1);
      arm();
    }
  };

  const bg =
    state === "go" ? "#28C76F" : state === "early" ? theme.colors.danger : theme.colors.surfaceAlt;
  const text = {
    wait: "Wait for green…",
    go: "TAP NOW",
    early: "Too early. Wait for green.",
  }[state];

  return (
    <GameFrame prompt="Reaction tap" hint={`Tap when it turns green. ${wins} good taps needed.`}>
      <Pressable
        onPress={press}
        style={{
          flex: 1,
          minHeight: 240,
          borderRadius: 24,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ fontSize: 26, fontWeight: "900", color: "#fff" }}>{text}</Text>
        <Text style={{ fontSize: 14, color: "rgba(255,255,255,0.8)", marginTop: 8 }}>
          {count}/{wins} done {best !== null ? `· best ${best} ms` : ""}
        </Text>
      </Pressable>
      {state === "early" ? (
        <Pressable onPress={arm} style={{ marginTop: 12 }}>
          <Text style={{ color: theme.colors.muted, textAlign: "center" }}>Tap to restart</Text>
        </Pressable>
      ) : null}
    </GameFrame>
  );
}
