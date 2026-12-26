import type { SoundId } from "../types";

export type SoundCategory =
  | "Classic"
  | "Gentle"
  | "Nature"
  | "Energetic"
  | "Extreme"
  | "Fun"
  | "Lo-fi"
  | "Study"
  | "My sounds";

export interface SoundInfo {
  id: SoundId;
  name: string;
  hint: string;
  category: SoundCategory;
  /** Pro sounds are locked on the free plan. */
  pro?: boolean;
}

export interface CustomSound {
  id: SoundId;
  name: string;
  uri: string;
}

export const SOUND_CATEGORIES: SoundCategory[] = [
  "Classic",
  "Gentle",
  "Nature",
  "Energetic",
  "Extreme",
  "Fun",
  "Lo-fi",
  "Study",
];

/**
 * Every bundled sound. The ids match the WAV file names in assets/sounds and
 * the OGG names in the Android ring service, so a closed app can play them.
 *
 * Each curated category has 3 free sounds and the rest need Pro. The free ones
 * are marked `pro: false`; every other paid sound carries `pro: true`.
 */
export const SOUNDS: SoundInfo[] = [
  /* -------------------------------- Classic ------------------------------- */
  { id: "siren", name: "Siren", hint: "The classic sweep", category: "Classic" },
  { id: "beeps", name: "Beeps", hint: "Sharp pips", category: "Classic" },
  { id: "chime", name: "Chime", hint: "Soft bells", category: "Classic" },
  { id: "dawn", name: "Dawn", hint: "Warm and slow", category: "Classic", pro: true },
  { id: "klaxon", name: "Klaxon", hint: "Two-tone horn", category: "Classic", pro: true },
  { id: "buzzer", name: "Buzzer", hint: "Flat and rude", category: "Classic", pro: true },
  { id: "pulse", name: "Pulse", hint: "Clean double pip", category: "Classic", pro: true },
  { id: "rampage", name: "Rampage", hint: "Fast rising run", category: "Classic", pro: true },
  { id: "alarmWave", name: "Alarm Wave", hint: "Four-tone wake pattern", category: "Classic", pro: true },
  { id: "oldBell", name: "Old Bell", hint: "Slow striking bell", category: "Classic", pro: true },

  /* -------------------------------- Gentle -------------------------------- */
  { id: "softbell", name: "Soft Bell", hint: "One long clear bell", category: "Gentle" },
  { id: "kalimba", name: "Kalimba", hint: "Plucked wooden notes", category: "Gentle" },
  { id: "musicBox", name: "Music Box", hint: "Tiny bright notes", category: "Gentle" },
  { id: "piano", name: "Piano", hint: "Warm piano arpeggio", category: "Gentle", pro: true },
  { id: "softPiano", name: "Soft Piano", hint: "Slow gentle notes", category: "Gentle", pro: true },
  { id: "gentlePad", name: "Gentle Pad", hint: "Wide soft chord", category: "Gentle", pro: true },
  { id: "slowStrings", name: "Slow Strings", hint: "Long warm bow", category: "Gentle", pro: true },
  { id: "breathe", name: "Breathe", hint: "Slow in and out tone", category: "Gentle", pro: true },
  { id: "glassChimes", name: "Glass Chimes", hint: "Bright bell partials", category: "Gentle", pro: true },
  { id: "marimba", name: "Marimba", hint: "Soft wooden notes", category: "Gentle", pro: true },
  { id: "harp", name: "Harp", hint: "Gentle rising notes", category: "Gentle", pro: true },
  { id: "velvetPad", name: "Velvet Pad", hint: "Dark smooth chord", category: "Gentle", pro: true },
  { id: "stillWater", name: "Still Water", hint: "Quiet airy hush", category: "Gentle", pro: true },
  { id: "longBreath", name: "Long Breath", hint: "Very slow swell", category: "Gentle", pro: true },

  /* -------------------------------- Nature -------------------------------- */
  { id: "forestRain", name: "Forest Rain", hint: "Rain and leaves", category: "Nature" },
  { id: "rain", name: "Rain", hint: "Steady soft rain", category: "Nature" },
  { id: "birds", name: "Birds", hint: "Morning chirps", category: "Nature" },
  { id: "oceanCalm", name: "Ocean Calm", hint: "Long slow swell", category: "Nature", pro: true },
  { id: "waves", name: "Waves", hint: "Slow sea swell", category: "Nature", pro: true },
  { id: "crickets", name: "Night Crickets", hint: "Warm summer night", category: "Nature", pro: true },
  { id: "stream", name: "Soft Stream", hint: "Bubbling water", category: "Nature", pro: true },
  { id: "leaves", name: "Wind in Leaves", hint: "Soft rustle", category: "Nature", pro: true },
  { id: "wind", name: "Wind", hint: "Low evening breeze", category: "Nature", pro: true },
  { id: "dawnBirds", name: "Dawn Birds", hint: "Chirps over a soft pad", category: "Nature", pro: true },
  { id: "thunderRain", name: "Thunder Rain", hint: "Rain with low thunder", category: "Nature", pro: true },
  { id: "forestNight", name: "Forest Night", hint: "Quiet night air", category: "Nature", pro: true },
  { id: "distantThunder", name: "Distant Thunder", hint: "Far rolling rumble", category: "Nature", pro: true },
  { id: "waterfall", name: "Waterfall", hint: "Soft falling water", category: "Nature", pro: true },
  { id: "mountainBreeze", name: "Mountain Breeze", hint: "Wide open air", category: "Nature", pro: true },
  { id: "lakeDawn", name: "Lake Dawn", hint: "Water and slow pad", category: "Nature", pro: true },

  /* ------------------------------- Energetic ------------------------------ */
  { id: "phonk", name: "Phonk Beat", hint: "Bass and cowbell", category: "Energetic" },
  { id: "arcade", name: "Arcade", hint: "Retro game start", category: "Energetic" },
  { id: "sunrise", name: "Sunrise Synth", hint: "Warm rising chords", category: "Energetic" },
  { id: "neon", name: "Neon Rush", hint: "Bright synth lead", category: "Energetic", pro: true },
  { id: "hyper", name: "Hyper Pop", hint: "Fast chord stabs", category: "Energetic", pro: true },
  { id: "laserRush", name: "Laser Rush", hint: "Fast square arpeggio", category: "Energetic", pro: true },
  { id: "synthwave", name: "Synthwave", hint: "Night drive arp", category: "Energetic", pro: true },
  { id: "nightDrive", name: "Night Drive", hint: "Driving bass arp", category: "Energetic", pro: true },
  { id: "stomp", name: "Stomp", hint: "Clap and metal hit", category: "Energetic", pro: true },
  { id: "drop", name: "The Drop", hint: "Long falling sweep", category: "Energetic", pro: true },
  { id: "glitch", name: "Glitch", hint: "Chopped digital bits", category: "Energetic", pro: true },
  { id: "hype", name: "Hype Beat", hint: "Kick, clap and cowbell", category: "Energetic", pro: true },

  /* -------------------------------- Extreme ------------------------------- */
  { id: "sledge", name: "Sledgehammer", hint: "Heavy kick and snare", category: "Extreme" },
  { id: "redAlert", name: "Red Alert", hint: "Urgent two-tone alert", category: "Extreme" },
  { id: "nitro", name: "Nitro", hint: "Fast noise and saw riser", category: "Extreme" },
  { id: "airRaid", name: "Air Raid", hint: "Rising and falling siren", category: "Extreme", pro: true },
  { id: "tornado", name: "Tornado", hint: "Roaring wind siren", category: "Extreme", pro: true },
  { id: "blast", name: "Blast", hint: "Hard low impact", category: "Extreme", pro: true },
  { id: "machineGun", name: "Machine Gun", hint: "Rapid hard hits", category: "Extreme", pro: true },
  { id: "thunderClap", name: "Thunder Clap", hint: "Crack and rumble", category: "Extreme", pro: true },
  { id: "electricStorm", name: "Electric Storm", hint: "Buzzing alarm tone", category: "Extreme", pro: true },
  { id: "finalBoss", name: "Final Boss", hint: "Fast low saw run", category: "Extreme", pro: true },

  /* ---------------------------------- Fun --------------------------------- */
  { id: "airhorn", name: "Air Horn", hint: "Meme horn", category: "Fun" },
  { id: "duck", name: "Duck", hint: "Angry quack", category: "Fun" },
  { id: "boing", name: "Boing", hint: "Spring bounce", category: "Fun" },
  { id: "nokia", name: "Old Phone", hint: "Nokia-style trill", category: "Fun", pro: true },
  { id: "fail", name: "Fail Horn", hint: "Wah wah wah", category: "Fun", pro: true },
  { id: "robot", name: "Robot", hint: "Ringing machine voice", category: "Fun", pro: true },
  { id: "frog", name: "Frog Horn", hint: "Croaking wake-up", category: "Fun", pro: true },
  { id: "cartoon", name: "Cartoon Dash", hint: "Fast comic slide", category: "Fun", pro: true },
  { id: "yodel", name: "Yodel", hint: "Wobbling mountain call", category: "Fun", pro: true },
  { id: "kazoo", name: "Kazoo", hint: "Buzzy comic tune", category: "Fun", pro: true },

  /* --------------------------------- Lo-fi -------------------------------- */
  { id: "lofiStudy", name: "Lo-Fi Study", hint: "Slow dusty chords", category: "Lo-fi" },
  { id: "lofiChords", name: "Lo-Fi Chords", hint: "Warm slow changes", category: "Lo-fi" },
  { id: "softGroove", name: "Soft Groove", hint: "Gentle low pulse", category: "Lo-fi" },
  { id: "lofi", name: "Lo-Fi Calm", hint: "Warm and dusty", category: "Lo-fi", pro: true },
  { id: "tapeDust", name: "Dusty Tape", hint: "Tape hiss and keys", category: "Lo-fi", pro: true },
  { id: "nightDesk", name: "Night Desk", hint: "Low chill beat", category: "Lo-fi", pro: true },
  { id: "cassette", name: "Cassette Rain", hint: "Lo-fi with rain", category: "Lo-fi", pro: true },
  { id: "warmKeys", name: "Warm Keys", hint: "Soft electric piano", category: "Lo-fi", pro: true },
  { id: "rainyLoop", name: "Rainy Loop", hint: "Rain and low hum", category: "Lo-fi", pro: true },
  { id: "dustyPiano", name: "Dusty Piano", hint: "Slow soft keys", category: "Lo-fi", pro: true },
  { id: "midnightKeys", name: "Midnight Keys", hint: "Very low chords", category: "Lo-fi", pro: true },
  { id: "eveningTape", name: "Evening Tape", hint: "Hiss and warm tone", category: "Lo-fi", pro: true },

  /* --------------------------------- Study -------------------------------- */
  { id: "deepFocus", name: "Deep Focus", hint: "Even hum and pad", category: "Study" },
  { id: "whiteSoft", name: "Soft Noise", hint: "Smooth white noise", category: "Study" },
  { id: "pinkNoise", name: "Pink Noise", hint: "Balanced soft noise", category: "Study" },
  { id: "brownNoise", name: "Brown Noise", hint: "Low steady rumble", category: "Study", pro: true },
  { id: "binaural", name: "Binaural Calm", hint: "Two-tone focus", category: "Study", pro: true },
  { id: "glassRain", name: "Rain on Glass", hint: "Light tapping rain", category: "Study", pro: true },
  { id: "rainyLibrary", name: "Rainy Library", hint: "Rain and page turns", category: "Study", pro: true },
  { id: "slowTicks", name: "Slow Ticks", hint: "Quiet steady clock", category: "Study", pro: true },
  { id: "warmDrone", name: "Warm Drone", hint: "Low constant tone", category: "Study", pro: true },
  { id: "quietRoom", name: "Quiet Room", hint: "Barely there hush", category: "Study", pro: true },
  { id: "pageTurns", name: "Page Turns", hint: "Soft paper and air", category: "Study", pro: true },
];

/** Ids of the three free sounds in each curated category. */
export const FREE_IDS: SoundId[] = SOUNDS.filter((sound) => !sound.pro).map((sound) => sound.id);

const SOURCES: Record<string, number> = {
  siren: require("../../assets/sounds/siren.wav"),
  beeps: require("../../assets/sounds/beeps.wav"),
  chime: require("../../assets/sounds/chime.wav"),
  dawn: require("../../assets/sounds/dawn.wav"),
  klaxon: require("../../assets/sounds/klaxon.wav"),
  buzzer: require("../../assets/sounds/buzzer.wav"),
  pulse: require("../../assets/sounds/pulse.wav"),
  rampage: require("../../assets/sounds/rampage.wav"),
  alarmWave: require("../../assets/sounds/alarmWave.wav"),
  oldBell: require("../../assets/sounds/oldBell.wav"),
  softbell: require("../../assets/sounds/softbell.wav"),
  kalimba: require("../../assets/sounds/kalimba.wav"),
  musicBox: require("../../assets/sounds/musicBox.wav"),
  piano: require("../../assets/sounds/piano.wav"),
  softPiano: require("../../assets/sounds/softPiano.wav"),
  gentlePad: require("../../assets/sounds/gentlePad.wav"),
  slowStrings: require("../../assets/sounds/slowStrings.wav"),
  breathe: require("../../assets/sounds/breathe.wav"),
  glassChimes: require("../../assets/sounds/glassChimes.wav"),
  marimba: require("../../assets/sounds/marimba.wav"),
  harp: require("../../assets/sounds/harp.wav"),
  velvetPad: require("../../assets/sounds/velvetPad.wav"),
  stillWater: require("../../assets/sounds/stillWater.wav"),
  longBreath: require("../../assets/sounds/longBreath.wav"),
  forestRain: require("../../assets/sounds/forestRain.wav"),
  rain: require("../../assets/sounds/rain.wav"),
  birds: require("../../assets/sounds/birds.wav"),
  oceanCalm: require("../../assets/sounds/oceanCalm.wav"),
  waves: require("../../assets/sounds/waves.wav"),
  crickets: require("../../assets/sounds/crickets.wav"),
  stream: require("../../assets/sounds/stream.wav"),
  leaves: require("../../assets/sounds/leaves.wav"),
  wind: require("../../assets/sounds/wind.wav"),
  dawnBirds: require("../../assets/sounds/dawnBirds.wav"),
  thunderRain: require("../../assets/sounds/thunderRain.wav"),
  forestNight: require("../../assets/sounds/forestNight.wav"),
  distantThunder: require("../../assets/sounds/distantThunder.wav"),
  waterfall: require("../../assets/sounds/waterfall.wav"),
  mountainBreeze: require("../../assets/sounds/mountainBreeze.wav"),
  lakeDawn: require("../../assets/sounds/lakeDawn.wav"),
  phonk: require("../../assets/sounds/phonk.wav"),
  arcade: require("../../assets/sounds/arcade.wav"),
  sunrise: require("../../assets/sounds/sunrise.wav"),
  neon: require("../../assets/sounds/neon.wav"),
  hyper: require("../../assets/sounds/hyper.wav"),
  laserRush: require("../../assets/sounds/laserRush.wav"),
  synthwave: require("../../assets/sounds/synthwave.wav"),
  nightDrive: require("../../assets/sounds/nightDrive.wav"),
  stomp: require("../../assets/sounds/stomp.wav"),
  drop: require("../../assets/sounds/drop.wav"),
  glitch: require("../../assets/sounds/glitch.wav"),
  hype: require("../../assets/sounds/hype.wav"),
  sledge: require("../../assets/sounds/sledge.wav"),
  redAlert: require("../../assets/sounds/redAlert.wav"),
  nitro: require("../../assets/sounds/nitro.wav"),
  airRaid: require("../../assets/sounds/airRaid.wav"),
  tornado: require("../../assets/sounds/tornado.wav"),
  blast: require("../../assets/sounds/blast.wav"),
  machineGun: require("../../assets/sounds/machineGun.wav"),
  thunderClap: require("../../assets/sounds/thunderClap.wav"),
  electricStorm: require("../../assets/sounds/electricStorm.wav"),
  finalBoss: require("../../assets/sounds/finalBoss.wav"),
  airhorn: require("../../assets/sounds/airhorn.wav"),
  duck: require("../../assets/sounds/duck.wav"),
  boing: require("../../assets/sounds/boing.wav"),
  nokia: require("../../assets/sounds/nokia.wav"),
  fail: require("../../assets/sounds/fail.wav"),
  robot: require("../../assets/sounds/robot.wav"),
  frog: require("../../assets/sounds/frog.wav"),
  cartoon: require("../../assets/sounds/cartoon.wav"),
  yodel: require("../../assets/sounds/yodel.wav"),
  kazoo: require("../../assets/sounds/kazoo.wav"),
  lofiStudy: require("../../assets/sounds/lofiStudy.wav"),
  lofiChords: require("../../assets/sounds/lofiChords.wav"),
  softGroove: require("../../assets/sounds/softGroove.wav"),
  lofi: require("../../assets/sounds/lofi.wav"),
  tapeDust: require("../../assets/sounds/tapeDust.wav"),
  nightDesk: require("../../assets/sounds/nightDesk.wav"),
  cassette: require("../../assets/sounds/cassette.wav"),
  warmKeys: require("../../assets/sounds/warmKeys.wav"),
  rainyLoop: require("../../assets/sounds/rainyLoop.wav"),
  dustyPiano: require("../../assets/sounds/dustyPiano.wav"),
  midnightKeys: require("../../assets/sounds/midnightKeys.wav"),
  eveningTape: require("../../assets/sounds/eveningTape.wav"),
  deepFocus: require("../../assets/sounds/deepFocus.wav"),
  whiteSoft: require("../../assets/sounds/whiteSoft.wav"),
  pinkNoise: require("../../assets/sounds/pinkNoise.wav"),
  brownNoise: require("../../assets/sounds/brownNoise.wav"),
  binaural: require("../../assets/sounds/binaural.wav"),
  glassRain: require("../../assets/sounds/glassRain.wav"),
  rainyLibrary: require("../../assets/sounds/rainyLibrary.wav"),
  slowTicks: require("../../assets/sounds/slowTicks.wav"),
  warmDrone: require("../../assets/sounds/warmDrone.wav"),
  quietRoom: require("../../assets/sounds/quietRoom.wav"),
  pageTurns: require("../../assets/sounds/pageTurns.wav"),
};

/** Sounds the user picked from the phone. The list lives in app settings. */
let registry: CustomSound[] = [];

export function setCustomSoundList(list: CustomSound[]): void {
  registry = list;
}

export const CUSTOM_PREFIX = "custom:";

export function customSoundId(id: string): SoundId {
  return `${CUSTOM_PREFIX}${id}`;
}

export function soundInfo(id: SoundId): SoundInfo {
  const bundled = SOUNDS.find((item) => item.id === id);
  if (bundled) return bundled;
  const mine = registry.find((item) => item.id === id);
  if (mine) return { id, name: mine.name, hint: "From your phone", category: "My sounds" };
  return SOUNDS[0];
}

export function soundName(id: SoundId): string {
  return soundInfo(id).name;
}

/** True when a Pro user is needed to use this sound. */
export function soundLocked(id: SoundId, pro: boolean): boolean {
  if (id.startsWith(CUSTOM_PREFIX)) return false;
  return !pro && Boolean(soundInfo(id).pro);
}

/** A playable source: a bundled asset id, or the URI of a phone file. */
export function soundSource(id: SoundId): number | { uri: string } | null {
  if (SOURCES[id]) return SOURCES[id];
  const mine = registry.find((item) => item.id === id);
  if (mine) return { uri: mine.uri };
  return SOURCES.siren;
}

export function soundsByCategory(category: SoundCategory): SoundInfo[] {
  return SOUNDS.filter((item) => item.category === category);
}

/** Grouped option list for the editor: bundled groups, then the user's files. */
export function soundGroups(): { category: SoundCategory; items: SoundInfo[] }[] {
  const groups = SOUND_CATEGORIES.map((category) => ({
    category,
    items: soundsByCategory(category),
  }));
  if (registry.length > 0) {
    groups.push({
      category: "My sounds",
      items: registry.map((item) => soundInfo(item.id)),
    });
  }
  return groups;
}

/**
 * Android notification channels need a sound that ships inside the app, so a
 * phone file falls back to one of the four bundled channel sounds.
 */
export function notifySoundFile(id: SoundId): string {
  const info = soundInfo(id);
  if (info.category === "Gentle" || info.category === "Nature" || info.category === "Study") {
    return "dawn.wav";
  }
  if (info.category === "Lo-fi" || info.category === "Energetic") return "chime.wav";
  if (info.category === "Fun" || info.category === "Extreme") return "beeps.wav";
  return "siren.wav";
}

/** All bundled sound ids, used to check a saved pick still exists. */
export function hasSound(id: SoundId): boolean {
  return Boolean(SOURCES[id]) || registry.some((item) => item.id === id);
}

/**
 * Every bundled sound ships in the Android ring service as a raw resource, so a
 * closed app can play it. The native name is the lower-case id.
 */
export function nativeSoundName(id: SoundId): string {
  return id.toLowerCase().replace(/[^a-z0-9_]/g, "");
}
