import type { TimerMethodId } from "../types";

export interface TimerMethod {
  id: TimerMethodId;
  name: string;
  emoji: string;
  /** Focus length in minutes. 0 means the length is free. */
  focus: number;
  /** Break length in minutes. 0 means no break. */
  rest: number;
  /** Number of focus blocks in a full session. */
  rounds: number;
  blurb: string;
  pro: boolean;
}

/** Popular focus methods, the same ones trending timer apps offer. */
export const TIMER_METHODS: TimerMethod[] = [
  {
    id: "classic",
    name: "Classic",
    emoji: "⏳",
    focus: 0,
    rest: 0,
    rounds: 1,
    blurb: "Any length you pick. One bell at the end.",
    pro: false,
  },
  {
    id: "pomodoro",
    name: "Pomodoro",
    emoji: "🍅",
    focus: 25,
    rest: 5,
    rounds: 4,
    blurb: "25 min focus, 5 min break, four rounds.",
    pro: true,
  },
  {
    id: "fiftytwo",
    name: "52 / 17",
    emoji: "⚡",
    focus: 52,
    rest: 17,
    rounds: 3,
    blurb: "Long focus, long break. A desk-work favourite.",
    pro: true,
  },
  {
    id: "ultradian",
    name: "Ultradian 90",
    emoji: "🌊",
    focus: 90,
    rest: 20,
    rounds: 2,
    blurb: "90 min deep work, then a real rest.",
    pro: true,
  },
  {
    id: "study",
    name: "Study 45",
    emoji: "📚",
    focus: 45,
    rest: 10,
    rounds: 4,
    blurb: "School-friendly blocks with short breaks.",
    pro: true,
  },
  {
    id: "deep",
    name: "Deep 120",
    emoji: "🕳️",
    focus: 120,
    rest: 25,
    rounds: 2,
    blurb: "Two hours of lock-in for a big task.",
    pro: true,
  },
];

export function timerMethod(id: TimerMethodId): TimerMethod {
  return TIMER_METHODS.find((method) => method.id === id) ?? TIMER_METHODS[0];
}
