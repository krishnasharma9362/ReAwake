import type { Difficulty } from "../types";

/**
 * Pure rules for every mission. The React games call these functions, and
 * scripts/logic_tests.mjs tests them with no phone and no React.
 * Every rule answers one question: when does a mission count as complete?
 */

/** The check result for a typed answer. */
export type AnswerResult = "correct" | "wrong" | "typing";

/** Math Sprint: rounds by difficulty (2, 3, 4 sums). */
export function mathRounds(difficulty: Difficulty): number {
  return difficulty + 1;
}

/** A math answer is checked only when it is complete. */
export function mathCheck(input: string, answer: number): AnswerResult {
  const clean = input.trim();
  if (clean.length === 0) return "typing";
  if (Number(clean) === answer) return "correct";
  if (clean.length >= String(answer).length) return "wrong";
  return "typing";
}

/** Typing, Word Scramble, Spell It and the tongue twister. */
export function textCheck(value: string, target: string): AnswerResult {
  const typed = value.trim().toLowerCase();
  const want = target.trim().toLowerCase();
  if (want.length > 0 && typed === want) return "correct";
  if (value.length >= target.length) return "wrong";
  return "typing";
}

/** Digit Memory: shows 3 + difficulty digits. */
export function digitMemoryLength(difficulty: Difficulty): number {
  return 3 + difficulty;
}

export function digitMemoryCheck(value: string, code: string): AnswerResult {
  const digits = value.replace(/[^0-9]/g, "");
  if (digits.length < code.length) return "typing";
  return digits === code ? "correct" : "wrong";
}

/* ---------- Light Grid and Colour Echo: three rounds, growing each round ---------- */

export const MEMORY_ROUNDS = 3;

/** Round 0, 1, 2: the pattern length grows with the round and difficulty. */
export function memoryLength(difficulty: Difficulty, round: number): number {
  return 1 + difficulty + round;
}

/** True only when the full round sequence is entered correctly. */
export function memoryPress(sequence: number[], entered: number[], cell: number): {
  next: number[];
  result: "match" | "miss" | "round_done";
} {
  const next = [...entered, cell];
  if (sequence[next.length - 1] !== cell) return { next: entered, result: "miss" };
  if (next.length === sequence.length) return { next, result: "round_done" };
  return { next, result: "match" };
}

/* ---------- Emoji Pairs and Card Pairs: all pairs, never one ---------- */

/** Pair count by difficulty: 3 easy, 4 medium, 5 hard. */
export function pairCount(difficulty: Difficulty): number {
  return 2 + difficulty;
}

export interface PairState {
  open: number[];
  done: number[];
}

export interface PairPress {
  state: PairState;
  result: "ignore" | "first" | "match" | "miss" | "solved";
}

/**
 * Tap one tile. A match stays open and counts. The mission is solved only
 * when every pair on the board is matched.
 */
export function pairPress(
  state: PairState,
  index: number,
  faces: string[],
  busy = false,
): PairPress {
  if (busy || state.open.includes(index) || state.done.includes(index)) {
    return { state, result: "ignore" };
  }
  if (state.open.length === 0) {
    return { state: { ...state, open: [index] }, result: "first" };
  }
  const first = state.open[0];
  if (faces[first] === faces[index]) {
    const done = [...state.done, first, index];
    const next = { open: [], done };
    return { state: next, result: done.length >= faces.length ? "solved" : "match" };
  }
  return { state: { open: [first, index], done: state.done }, result: "miss" };
}

/* ---------- Number Order ---------- */

/** Count by difficulty: 6 easy, 9 medium, 12 hard. */
export function numberOrderCount(difficulty: Difficulty): number {
  return difficulty === 1 ? 6 : difficulty === 2 ? 9 : 12;
}

export function numberOrderPress(
  next: number,
  count: number,
  value: number,
): { next: number; result: "ok" | "solved" | "wrong" } {
  if (value !== next) return { next: 1, result: "wrong" };
  if (next === count) return { next, result: "solved" };
  return { next: next + 1, result: "ok" };
}

/* ---------- Odd One Out ---------- */

/** Rounds by difficulty: 2 easy, 3 medium, 4 hard. */
export function oddOneOutRounds(difficulty: Difficulty): number {
  return difficulty + 1;
}

/** Grid size by difficulty: 9, 12, 16 tiles. */
export function oddOneOutSize(difficulty: Difficulty): number {
  return difficulty === 1 ? 9 : difficulty === 2 ? 12 : 16;
}

/* ---------- Reaction Tap ---------- */

/** Good taps needed by difficulty. */
export function reactionWins(difficulty: Difficulty): number {
  return difficulty;
}

/* ---------- Colour Trap ---------- */

/** Correct picks by difficulty: 2, 3, 4. A wrong pick keeps the round. */
export function colorTrapRounds(difficulty: Difficulty): number {
  return difficulty + 1;
}

/* ---------- Sensor and body missions: target and difficulty ---------- */

export function shakeTarget(target: number | undefined): number {
  return target ?? 20;
}

export function walkTarget(target: number | undefined): number {
  return target ?? 40;
}

export function tapFrenzyTarget(target: number | undefined): number {
  return target ?? 30;
}

export function screamTarget(target: number | undefined, difficulty: Difficulty): number {
  return target ?? 1400 + difficulty * 500;
}

/** Number of help taps that finish Scream It when the mic hears nothing. */
export const SCREAM_SKIP_TAPS = 10;

/** Spell It word length band by difficulty. */
export function spellWordFits(word: string, difficulty: Difficulty): boolean {
  if (difficulty === 1) return word.length <= 4;
  if (difficulty === 2) return word.length === 4 || word.length === 5;
  return word.length >= 5;
}

/** Rep Counter target: user target or 8 reps. */
export function aiRepTarget(target: number | undefined): number {
  return target ?? 8;
}

/** AI Plank seconds: user target or 20 seconds. */
export function aiPlankTarget(target: number | undefined): number {
  return target ?? 20;
}

/** AI Hunt: three items. */
export const AI_HUNT_ITEMS = 3;
