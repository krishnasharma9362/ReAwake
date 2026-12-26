import { SOUNDS, type SoundInfo, type SoundCategory } from "./sounds";
import type { SoundId } from "../types";

/**
 * The sound picker shelves. Every shelf is built from the bundled set, so each
 * track works offline. Each curated shelf holds at least 10 distinct sounds,
 * with 3 free and the rest Pro.
 */
export interface PickerShelf {
  id: string;
  title: string;
  note?: string;
  ids: SoundId[];
}

function idsOf(category: SoundCategory): SoundId[] {
  return SOUNDS.filter((sound) => sound.category === category).map((sound) => sound.id);
}

export const SHELVES: PickerShelf[] = [
  {
    id: "classic",
    title: "Classic",
    note: "Traditional alarm tones and strong wake-up beeps.",
    ids: idsOf("Classic"),
  },
  {
    id: "gentle",
    title: "Gentle",
    note: "Soft mornings. These rise slowly with Extreme Wake Mode.",
    ids: idsOf("Gentle"),
  },
  {
    id: "nature",
    title: "Nature",
    note: "Rain, water, birds and night air.",
    ids: idsOf("Nature"),
  },
  {
    id: "energetic",
    title: "Energetic",
    note: "Beats and bright synths that get you out of bed.",
    ids: idsOf("Energetic"),
  },
  {
    id: "extreme",
    title: "Extreme",
    note: "High intensity. Use with Extreme Wake Mode.",
    ids: idsOf("Extreme"),
  },
  {
    id: "featured",
    title: "Featured",
    note: "A curated pack made for ReWakey. It is not a live chart.",
    ids: [
      "phonk",
      "arcade",
      "sunrise",
      "neon",
      "laserRush",
      "hyper",
      "synthwave",
      "nightDrive",
      "stomp",
      "drop",
    ],
  },
  {
    id: "fun",
    title: "Meme and fun",
    note: "Original comic sounds. No clips are copied from other apps.",
    ids: idsOf("Fun"),
  },
  {
    id: "lofi",
    title: "Lo-fi",
    note: "Slow dusty chords for sleep and study.",
    ids: idsOf("Lo-fi"),
  },
  {
    id: "study",
    title: "Study",
    note: "Steady noise and quiet rooms for focus.",
    ids: idsOf("Study"),
  },
];

/** The Featured shelf ids. Kept as an alias for older callers. */
export const TRENDING_IDS: SoundId[] = SHELVES.find((shelf) => shelf.id === "featured")!.ids;

export interface PickerSection {
  id: string;
  title: string;
  note?: string;
  items: SoundInfo[];
}

/** Shelves with one home per sound, plus a catch-all for anything left over. */
export function defaultShelves(): PickerSection[] {
  const used = new Set<SoundId>();
  const sections: PickerSection[] = [];
  for (const shelf of SHELVES) {
    const items = shelf.ids
      .filter((id) => !used.has(id))
      .map((id) => SOUNDS.find((sound) => sound.id === id))
      .filter((sound): sound is SoundInfo => Boolean(sound));
    for (const item of items) used.add(item.id);
    if (items.length > 0) {
      sections.push({ id: shelf.id, title: shelf.title, note: shelf.note, items });
    }
  }
  const rest = SOUNDS.filter((sound) => !used.has(sound.id));
  if (rest.length > 0) {
    sections.push({ id: "other", title: "More sounds", items: rest });
  }
  return sections;
}

export function featuredSounds(): SoundInfo[] {
  return TRENDING_IDS.map((id) => SOUNDS.find((sound) => sound.id === id)).filter(
    (sound): sound is SoundInfo => Boolean(sound),
  );
}

/** The old name, kept for callers that still ask for trending sounds. */
export const trendingSounds = featuredSounds;

export function favouriteSounds(ids: SoundId[], extra: SoundInfo[] = []): SoundInfo[] {
  const all = [...SOUNDS, ...extra];
  return ids
    .map((id) => all.find((sound) => sound.id === id))
    .filter((sound): sound is SoundInfo => Boolean(sound));
}

/** Search every name, hint and category. Case does not matter. */
export function searchSounds(query: string, extra: SoundInfo[] = []): SoundInfo[] {
  const text = query.trim().toLowerCase();
  if (text.length === 0) return [];
  return [...SOUNDS, ...extra].filter((sound) => {
    const haystack = `${sound.name} ${sound.hint} ${sound.category}`.toLowerCase();
    return haystack.includes(text);
  });
}

/** Shelf name for one sound, so a row can show its group. */
export function shelfName(id: SoundId): string {
  for (const section of defaultShelves()) {
    if (section.items.some((item) => item.id === id)) return section.title;
  }
  return "Sound";
}

/**
 * One entry per track: the fields the app needs to play it and to show its
 * entitlement. Every entry points at a file that really exists in the app, so
 * no track is listed without audio.
 */
export interface SoundManifestEntry {
  id: SoundId;
  name: string;
  category: SoundCategory;
  free: boolean;
  seconds: number;
  format: "wav";
  /** Bundled tracks ship inside the APK and need no download. */
  source: "bundled" | "phone";
  path: string;
  licence: string;
  downloaded: boolean;
}

export function soundManifest(): SoundManifestEntry[] {
  return SOUNDS.map((sound) => ({
    id: sound.id,
    name: sound.name,
    category: sound.category,
    free: !sound.pro,
    seconds: sound.category === "Nature" || sound.category === "Study" ||
      sound.category === "Lo-fi" || sound.category === "Gentle"
      ? 10
      : 8,
    format: "wav" as const,
    source: "bundled" as const,
    path: `assets/sounds/${sound.id}.wav`,
    licence: "Original audio, generated for ReWakey Alarm. All rights reserved.",
    downloaded: true,
  }));
}
