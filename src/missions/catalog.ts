import type { MissionId } from "../types";

export type MissionTag = "Logic" | "Memory" | "Focus" | "Body";

export interface MissionInfo {
  id: MissionId;
  name: string;
  emoji: string;
  blurb: string;
  /** What the user must do, in plain words. Shown in the info pop-up. */
  how: string;
  tag: MissionTag;
  sensor?: boolean;
  /** False when the game ignores the difficulty level. */
  usesDifficulty?: boolean;
}

export const MISSIONS: MissionInfo[] = [
  {
    id: "math",
    name: "Math Sprint",
    emoji: "➗",
    blurb: "Solve the sums.",
    how: "Two to four sums show up, by difficulty. Tap each answer on the keypad. It checks itself when the answer is complete. A wrong answer lets you try again.",
    tag: "Logic",
  },
  {
    id: "memoryGrid",
    name: "Light Grid",
    emoji: "🔆",
    blurb: "Repeat the lit pattern.",
    how: "Some tiles light up in a set order. Watch them, then tap the same tiles in the same order. Three rounds in a row, and each round is longer. Finish all three to stop the alarm.",
    tag: "Memory",
  },
  {
    id: "shake",
    name: "Shake It",
    emoji: "📳",
    blurb: "Shake the phone 20 times.",
    how: "Hold the phone and shake it. A bar fills with every shake. Reach the target (20 by default) to stop the alarm. Keep the phone in your hand.",
    tag: "Body",
    sensor: true,
  },
  {
    id: "walk",
    name: "Walk It",
    emoji: "🚶",
    blurb: "Walk enough steps to stop it.",
    how: "Get out of bed and walk. The step counter fills a bar. Reach the step target (40 by default) to stop the alarm. Keep the phone in your hand or pocket while you walk.",
    tag: "Body",
    sensor: true,
  },
  {
    id: "scream",
    name: "Scream It",
    emoji: "📣",
    blurb: "Shout loud to stop it.",
    how: "Take a breath and shout. The alarm sound pauses so the mic hears only you. Fill the meter with your voice to stop the alarm. A quiet room makes it easier.",
    tag: "Body",
    sensor: true,
  },
  {
    id: "tapFrenzy",
    name: "Tap Frenzy",
    emoji: "👆",
    blurb: "Tap the pad 30 times.",
    how: "Tap the big pad as fast as you can. The ring shows your count. Reach the target (30 by default) and the alarm stops.",
    tag: "Body",
  },
  {
    id: "typing",
    name: "Type It",
    emoji: "⌨️",
    blurb: "Type a full sentence.",
    how: "A sentence appears on screen. Type it letter by letter. It passes by itself on an exact match.",
    tag: "Focus",
  },
  {
    id: "patternRecall",
    name: "Colour Echo",
    emoji: "🎨",
    blurb: "Echo the colour pattern.",
    how: "Four colours flash one by one. Tap the colours in the same order. The pattern gets one step longer each round. Finish all three rounds to stop the alarm.",
    tag: "Memory",
  },
  {
    id: "reaction",
    name: "Reaction Tap",
    emoji: "⚡",
    blurb: "Tap the instant it turns green.",
    how: "The pad stays red for a random time. Tap the moment it turns green. A fast tap passes. A tap too early starts the round again.",
    tag: "Focus",
  },
  {
    id: "scramble",
    name: "Word Scramble",
    emoji: "🔤",
    blurb: "Unscramble a morning word.",
    how: "The letters of a word are mixed up. Type the word. It checks itself when the word is complete. A wrong word shows a hint and lets you try again.",
    tag: "Logic",
    usesDifficulty: false,
  },
  {
    id: "emojiPairs",
    name: "Emoji Pairs",
    emoji: "😀",
    blurb: "Find every matching emoji pair.",
    how: "Tiles hide emojis. Turn over two tiles at a time. A matching pair stays open. Find every pair on the board to stop the alarm. Easy has 3 pairs, Medium 4, Hard 5.",
    tag: "Memory",
  },
  {
    id: "colorTrap",
    name: "Colour Trap",
    emoji: "🟣",
    blurb: "Pick the ink, not the word.",
    how: "A colour word is printed in a different ink, for example the word BLUE in red. Tap the colour of the ink, not the word. Finish the set number of picks (2, 3 or 4 by difficulty). A wrong pick keeps the same round.",
    tag: "Focus",
  },
  {
    id: "numberOrder",
    name: "Number Order",
    emoji: "🔢",
    blurb: "Tap the numbers in order.",
    how: "The numbers are spread over the screen. Tap them in order, starting at 1. Tap 1 to 6 on Easy, 1 to 9 on Medium, or 1 to 12 on Hard. A wrong tap starts you again from 1.",
    tag: "Logic",
  },
  {
    id: "oddOneOut",
    name: "Odd One Out",
    emoji: "👀",
    blurb: "Spot the different tile.",
    how: "A grid of tiles shows one tile that is slightly different. Find it and tap it. The grid is bigger and has more rounds on higher difficulty.",
    tag: "Focus",
  },
  {
    id: "digitMemory",
    name: "Digit Memory",
    emoji: "🧠",
    blurb: "Remember and type the digits.",
    how: "A row of digits shows for a few seconds. Then it hides. Type the digits in the same order. It checks itself at the full length.",
    tag: "Memory",
  },
  {
    id: "spellIt",
    name: "Spell It",
    emoji: "✏️",
    blurb: "Spell the picture word.",
    how: "A picture appears. Type the word for it. It checks itself at the full length. Easy uses short words and Hard uses longer words.",
    tag: "Logic",
  },
  {
    id: "cardPairs",
    name: "Card Pairs",
    emoji: "🃏",
    blurb: "Turn over every matching pair.",
    how: "Flip two cards at a time. Matching cards stay face up. Turn over every pair on the board to stop the alarm. Easy has 3 pairs, Medium 4, Hard 5.",
    tag: "Memory",
  },
];

const AI_MISSIONS: MissionInfo[] = [
  { id: "aiPushups", name: "AI Push-ups", emoji: "💪", blurb: "Do push-ups with the phone on you.", how: "No camera is used. Move the phone to count each push-up. Do the target count (8 by default).", tag: "Body", sensor: true },
  { id: "aiSquats", name: "AI Squats", emoji: "🧎", blurb: "Do squats with the phone on you.", how: "No camera is used. Move the phone to count each squat. Do the target count (8 by default).", tag: "Body", sensor: true },
  { id: "aiJumpingJacks", name: "AI Jumping Jacks", emoji: "🤸", blurb: "Do jumping jacks with the phone in hand.", how: "No camera is used. Move the phone to count each jumping jack. Do the target count (8 by default).", tag: "Body", sensor: true },
  { id: "aiPlank", name: "AI Plank", emoji: "🧘", blurb: "Hold a plank for 20 seconds.", how: "Hold a plank for the target time (20 seconds by default). The timer runs while the mission is open.", tag: "Body" },
  { id: "aiHunt", name: "AI Hunt", emoji: "🔎", blurb: "Find items in the room.", how: "Find three items in your room and tap I found it for each one. No camera is used.", tag: "Body" },
  { id: "aiTongueTwister", name: "AI Tongue Twister", emoji: "🗣️", blurb: "Say a tongue twister.", how: "Say the phrase out loud, then type it exactly. A wrong line lets you try again.", tag: "Focus" },
];
// @ts-ignore
MISSIONS.push(...AI_MISSIONS);

export const MISSION_MAP: Record<MissionId, MissionInfo> = MISSIONS.reduce(
  (map, mission) => {
    map[mission.id] = mission;
    return map;
  },
  {} as Record<MissionId, MissionInfo>,
);

export function isMissionId(value: string | undefined | null): value is MissionId {
  if (!value) return false;
  return Boolean(MISSION_MAP[value as MissionId]);
}

export type MissionCategory = "Math & Logic" | "Memory" | "Body & Movement" | "Focus";

/** One visible section in the mission picker. Every mission has one tag. */
export const MISSION_CATEGORIES: { name: MissionCategory; icon: string; note: string }[] = [
  { name: "Math & Logic", icon: "➗", note: "Numbers, words and order" },
  { name: "Memory", icon: "🧠", note: "Patterns and recall" },
  { name: "Body & Movement", icon: "🏃", note: "Move, shake or speak" },
  { name: "Focus", icon: "🎯", note: "Fast attention tasks" },
];

export function missionCategory(mission: MissionInfo): MissionCategory {
  if (mission.tag === "Logic") return "Math & Logic";
  if (mission.tag === "Body") return "Body & Movement";
  return mission.tag;
}

export function missionsByCategory(category: MissionCategory): MissionInfo[] {
  return MISSIONS.filter((mission) => missionCategory(mission) === category);
}

export const FREE_MISSION_LIMIT = 2;
export const PRO_MISSION_LIMIT = 5;
export const MAX_SELECTED = PRO_MISSION_LIMIT;

export function missionLimit(pro: boolean): number {
  return pro ? PRO_MISSION_LIMIT : FREE_MISSION_LIMIT;
}

export interface MissionTargetRange {
  min: number;
  max: number;
  defaultValue: number;
}

export function missionTargetRange(id: MissionId): MissionTargetRange | null {
  switch (id) {
    case "shake":
      return { min: 10, max: 100, defaultValue: 20 };
    case "walk":
      return { min: 10, max: 200, defaultValue: 40 };
    case "tapFrenzy":
      return { min: 10, max: 100, defaultValue: 30 };
    case "aiPushups":
    case "aiSquats":
    case "aiJumpingJacks":
      return { min: 4, max: 50, defaultValue: 8 };
    case "aiPlank":
      return { min: 10, max: 120, defaultValue: 20 };
    default:
      return null;
  }
}
