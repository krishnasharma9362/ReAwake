import type { MissionId } from "../types";
import { ScreamIt, ShakeIt, TapFrenzy, WalkIt } from "./bodyGames";
import { AiHunt, AiJumpingJacks, AiPlank, AiPushups, AiSquats, AiTongueTwister } from "./aiGames";
import {
  DigitMemory,
  MathSprint,
  NumberOrder,
  SpellIt,
  TypingTest,
  WordScramble,
} from "./textGames";
import {
  CardPairs,
  ColorTrap,
  EmojiPairs,
  MemoryGrid,
  OddOneOut,
  PatternRecall,
  ReactionTap,
} from "./visualGames";
import type { GameProps } from "./shared";

export function MissionGame({ id, ...props }: GameProps & { id: MissionId }) {
  switch (id) {
    case "math":
      return <MathSprint {...props} />;
    case "memoryGrid":
      return <MemoryGrid {...props} />;
    case "shake":
      return <ShakeIt {...props} />;
    case "walk":
      return <WalkIt {...props} />;
    case "scream":
      return <ScreamIt {...props} />;
    case "tapFrenzy":
      return <TapFrenzy {...props} />;
    case "typing":
      return <TypingTest {...props} />;
    case "patternRecall":
      return <PatternRecall {...props} />;
    case "reaction":
      return <ReactionTap {...props} />;
    case "scramble":
      return <WordScramble {...props} />;
    case "emojiPairs":
      return <EmojiPairs {...props} />;
    case "colorTrap":
      return <ColorTrap {...props} />;
    case "numberOrder":
      return <NumberOrder {...props} />;
    case "oddOneOut":
      return <OddOneOut {...props} />;
    case "digitMemory":
      return <DigitMemory {...props} />;
    case "spellIt":
      return <SpellIt {...props} />;
    case "cardPairs":
      return <CardPairs {...props} />;
    case "aiPushups":
      return <AiPushups {...props} />;
    case "aiSquats":
      return <AiSquats {...props} />;
    case "aiJumpingJacks":
      return <AiJumpingJacks {...props} />;
    case "aiPlank":
      return <AiPlank {...props} />;
    case "aiHunt":
      return <AiHunt {...props} />;
    case "aiTongueTwister":
      return <AiTongueTwister {...props} />;
    default:
      return <MathSprint {...props} />;
  }
}
