// Fake-clock and mission logic regression tests for v2.11.0.
// Node 24 runs the TypeScript files directly (type stripping). Run with:
//   node scripts/logic_tests.mjs
import assert from "node:assert/strict";
import {
  clampTime,
  nextOccurrence,
  formatCountdown,
  repeatLabel,
} from "../src/lib/time.ts";
import {
  AI_HUNT_ITEMS,
  MEMORY_ROUNDS,
  SCREAM_SKIP_TAPS,
  aiPlankTarget,
  aiRepTarget,
  colorTrapRounds,
  digitMemoryCheck,
  digitMemoryLength,
  mathCheck,
  mathRounds,
  memoryLength,
  memoryPress,
  numberOrderCount,
  numberOrderPress,
  oddOneOutRounds,
  oddOneOutSize,
  pairCount,
  pairPress,
  reactionWins,
  screamTarget,
  shakeTarget,
  spellWordFits,
  tapFrenzyTarget,
  textCheck,
  walkTarget,
} from "../src/lib/gameLogic.ts";
import { quotesMatch, QUOTES } from "../src/lib/quotes.ts";

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}`);
    console.error(error.message);
    process.exitCode = 1;
  }
}

const alarm = (hour, minute, extra = {}) => ({
  id: "a",
  hour,
  minute,
  label: "",
  days: [],
  enabled: true,
  sound: "dawn",
  missions: ["math"],
  difficulty: 2,
  snoozeMin: 0,
  snoozeLimit: 0,
  ramp: true,
  loud: false,
  wakeCheck: false,
  checkDelay: 3,
  ...extra,
});

/* ---------------- Fake-clock schedule tests ---------------- */

test("schedule: 12:59 saved at 12:58:30 rings at 12:59:00, never earlier", () => {
  const from = new Date(2026, 11, 31, 12, 58, 30, 0);
  const at = nextOccurrence(alarm(12, 59), from);
  assert.equal(at.getTime(), new Date(2026, 11, 31, 12, 59, 0, 0).getTime());
  assert.ok(at.getTime() > from.getTime());
});

test("schedule: saving at the exact set minute rings tomorrow, never now", () => {
  const from = new Date(2026, 11, 31, 12, 59, 0, 0);
  const at = nextOccurrence(alarm(12, 59), from);
  assert.equal(at.getTime(), new Date(2027, 0, 1, 12, 59, 0, 0).getTime());
});

test("schedule: saving at 12:59:01 rings tomorrow, not in the past", () => {
  const from = new Date(2026, 11, 31, 12, 59, 1, 0);
  const at = nextOccurrence(alarm(12, 59), from);
  assert.equal(at.getTime(), new Date(2027, 0, 1, 12, 59, 0, 0).getTime());
});

test("schedule: a 59th minute never rounds down to 58", () => {
  const from = new Date(2026, 11, 31, 12, 57, 59, 999);
  const at = nextOccurrence(alarm(12, 59), from);
  assert.equal(at.getMinutes(), 59);
  assert.equal(at.getSeconds(), 0);
});

test("schedule: repeating alarm picks the next allowed weekday", () => {
  // 2026-12-31 is a Thursday. Monday alarm -> 2027-01-04.
  const from = new Date(2026, 11, 31, 13, 0, 0, 0);
  const at = nextOccurrence(alarm(7, 0, { days: [1] }), from);
  assert.equal(at.getDay(), 1);
  assert.ok(at.getTime() > from.getTime());
});

test("schedule: one-time alarm in the past today moves to tomorrow", () => {
  const from = new Date(2026, 11, 31, 23, 59, 0, 0);
  const at = nextOccurrence(alarm(0, 0), from);
  assert.equal(at.getTime(), new Date(2027, 0, 1, 0, 0, 0, 0).getTime());
});

test("schedule: disabled alarm has no next ring", () => {
  assert.equal(nextOccurrence(alarm(7, 0, { enabled: false }), new Date()), null);
});

test("time: clampTime keeps bad input inside the clock range", () => {
  assert.deepEqual(clampTime(25, 99), { hour: 23, minute: 59 });
  assert.deepEqual(clampTime(-3, -1), { hour: 0, minute: 0 });
  assert.deepEqual(clampTime(12, 59), { hour: 12, minute: 59 });
});

test("time: nextOccurrence clamps an out-of-range saved time", () => {
  const from = new Date(2026, 11, 31, 12, 0, 0, 0);
  const at = nextOccurrence(alarm(25, 99), from);
  assert.equal(at.getHours(), 23);
  assert.equal(at.getMinutes(), 59);
});

test("time: countdown never shows a negative time", () => {
  assert.equal(formatCountdown(-5000), "0s");
  assert.equal(formatCountdown(65_000), "1m 05s");
});

test("time: repeat labels are stable", () => {
  assert.equal(repeatLabel([]), "Once");
  assert.equal(repeatLabel([1, 2, 3, 4, 5]), "Weekdays");
  assert.equal(repeatLabel([0, 1, 2, 3, 4, 5, 6]), "Every day");
});

/* ---------------- Mission rules ---------------- */

test("math: only a full answer counts; wrong answer gives a retry", () => {
  assert.equal(mathRounds(1), 2);
  assert.equal(mathRounds(3), 4);
  assert.equal(mathCheck("1", 15), "typing");
  assert.equal(mathCheck("15", 15), "correct");
  assert.equal(mathCheck("14", 15), "wrong");
});

test("typing, scramble, spell: exact text only", () => {
  assert.equal(textCheck("i am awake", "i am awake and ready"), "typing");
  assert.equal(textCheck("  I am Awake and Ready ", "i am awake and ready"), "correct");
  assert.equal(textCheck("i am awake and readyy", "i am awake and ready"), "wrong");
});

test("digit memory: length grows with difficulty and wrong clears", () => {
  assert.equal(digitMemoryLength(1), 4);
  assert.equal(digitMemoryLength(3), 6);
  assert.equal(digitMemoryCheck("12", "1234"), "typing");
  assert.equal(digitMemoryCheck("1234", "1234"), "correct");
  assert.equal(digitMemoryCheck("1235", "1234"), "wrong");
  assert.equal(digitMemoryCheck("00001234", "1234"), "wrong");
});

test("light grid and colour echo: three rounds, growing length, full entry only", () => {
  assert.equal(MEMORY_ROUNDS, 3);
  assert.equal(memoryLength(1, 0), 2);
  assert.equal(memoryLength(1, 2), 4);
  assert.equal(memoryLength(3, 2), 6);
  const seq = [1, 2, 1];
  assert.equal(memoryPress(seq, [], 1).result, "match");
  assert.equal(memoryPress(seq, [1], 1).result, "miss");
  assert.equal(memoryPress(seq, [1], 2).result, "match");
  assert.equal(memoryPress(seq, [1, 2], 1).result, "round_done");
});

test("emoji pairs and card pairs: every pair is required, not one", () => {
  assert.equal(pairCount(1), 3);
  assert.equal(pairCount(2), 4);
  assert.equal(pairCount(3), 5);
  // Three pairs on Easy (6 tiles).
  const faces = ["a", "b", "c", "a", "b", "c"];
  let state = { open: [], done: [] };
  let result;
  result = pairPress(state, 0, faces, false);
  assert.equal(result.result, "first");
  state = result.state;
  result = pairPress(state, 3, faces, false);
  assert.equal(result.result, "match");
  state = result.state;
  assert.equal(state.done.length, 2);
  result = pairPress(state, 1, faces, false);
  state = result.state;
  result = pairPress(state, 4, faces, false);
  assert.equal(result.result, "match");
  state = result.state;
  result = pairPress(state, 2, faces, false);
  state = result.state;
  result = pairPress(state, 5, faces, false);
  assert.equal(result.result, "solved");
  assert.equal(result.state.done.length, 6);
});

test("pairs: a mismatch closes the pair and never counts it", () => {
  const faces = ["a", "a", "b", "b"];
  let state = pairPress({ open: [], done: [] }, 0, faces).state;
  const miss = pairPress(state, 2, faces);
  assert.equal(miss.result, "miss");
  assert.deepEqual(miss.state.done, []);
  assert.equal(miss.state.open.length, 2);
  // A tap while busy or on an open tile is ignored.
  assert.equal(pairPress(miss.state, 1, faces, true).result, "ignore");
  assert.equal(pairPress(miss.state, 0, faces).result, "ignore");
});

test("number order: count by difficulty, wrong tap resets to 1", () => {
  assert.equal(numberOrderCount(1), 6);
  assert.equal(numberOrderCount(2), 9);
  assert.equal(numberOrderCount(3), 12);
  assert.deepEqual(numberOrderPress(1, 6, 2), { next: 1, result: "wrong" });
  assert.deepEqual(numberOrderPress(1, 6, 1), { next: 2, result: "ok" });
  assert.deepEqual(numberOrderPress(6, 6, 6), { next: 6, result: "solved" });
});

test("odd one out: rounds and grid grow with difficulty", () => {
  assert.equal(oddOneOutRounds(1), 2);
  assert.equal(oddOneOutRounds(3), 4);
  assert.equal(oddOneOutSize(1), 9);
  assert.equal(oddOneOutSize(2), 12);
  assert.equal(oddOneOutSize(3), 16);
});

test("colour trap, reaction and body targets follow difficulty and user target", () => {
  assert.equal(colorTrapRounds(1), 2);
  assert.equal(colorTrapRounds(3), 4);
  assert.equal(reactionWins(2), 2);
  assert.equal(shakeTarget(undefined), 20);
  assert.equal(shakeTarget(55), 55);
  assert.equal(walkTarget(undefined), 40);
  assert.equal(walkTarget(120), 120);
  assert.equal(tapFrenzyTarget(undefined), 30);
  assert.equal(tapFrenzyTarget(70), 70);
  assert.equal(screamTarget(undefined, 1), 1900);
  assert.equal(screamTarget(undefined, 3), 2900);
  assert.equal(screamTarget(5000, 3), 5000);
  assert.equal(SCREAM_SKIP_TAPS, 10);
});

test("spell it: difficulty chooses the word length band", () => {
  assert.equal(spellWordFits("egg", 1), true);
  assert.equal(spellWordFits("brush", 1), false);
  assert.equal(spellWordFits("tooth", 2), true);
  assert.equal(spellWordFits("glass", 3), true);
  assert.equal(spellWordFits("cup", 3), false);
});

test("AI missions: targets and full completion counts", () => {
  assert.equal(aiRepTarget(undefined), 8);
  assert.equal(aiRepTarget(15), 15);
  assert.equal(aiPlankTarget(undefined), 20);
  assert.equal(aiPlankTarget(45), 45);
  assert.equal(AI_HUNT_ITEMS, 3);
});

test("wake-up check: the line passes only on the full quote", () => {
  for (const quote of QUOTES) {
    assert.equal(quotesMatch(quote.text, quote.text), true);
    assert.equal(quotesMatch(quote.text.slice(0, 10), quote.text), false);
    assert.equal(quotesMatch(`${quote.text} extra`, quote.text), false);
  }
});

console.log(`\n${passed} logic tests passed.`);
