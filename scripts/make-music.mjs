/**
 * Builds the calm music set: lo-fi, soft, nature and study tracks.
 * Every file is a small seamless WAV loop, so the app needs no downloads.
 * Run: node scripts/make-music.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 16000;
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "sounds");
mkdirSync(OUT, { recursive: true });

const TAU = Math.PI * 2;
const sin = (freq, t) => Math.sin(TAU * freq * t);
const tri = (freq, t) => 1 - 4 * Math.abs(((freq * t) % 1) - 0.5);
const hash = (i) => (Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
const noise = (i) => hash(i) * 2 - 1;

/** Smooth hiss: one-pole low pass over the noise, so it sounds soft, not harsh. */
function makeSmooth(amount = 0.02) {
  let value = 0;
  return (i) => {
    value += (noise(i) - value) * amount;
    return value;
  };
}

/** Brown noise: integrated noise, low and warm. */
function makeBrown() {
  let last = 0;
  return (i) => {
    last = (last + 0.02 * noise(i)) / 1.02;
    return last * 3.2;
  };
}

function wav(seconds, sample) {
  const frames = Math.floor(RATE * seconds);
  const buffer = Buffer.alloc(44 + frames * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + frames * 2, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(RATE, 24);
  buffer.writeUInt32LE(RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i += 1) {
    const t = i / RATE;
    const value = Math.max(-1, Math.min(1, sample(t, seconds, i)));
    buffer.writeInt16LE(Math.round(value * 30000), 44 + i * 2);
  }
  return buffer;
}

const fade = (t, total, ms = 400) => {
  const edge = ms / 1000;
  return Math.max(0, Math.min(1, Math.min(t / edge, (total - t) / edge)));
};

/** Slow swell that repeats a whole number of times, so the loop is seamless. */
const breathe = (t, total, cycles) => 0.5 + 0.5 * Math.sin(TAU * (cycles / total) * t - Math.PI / 2);

const tracks = [];
const add = (id, seconds, sample) => tracks.push({ id, seconds, sample });

/* --------------------------------- Lo-fi -------------------------------- */

const lofiChord = (root, t, detune = 0) => {
  const notes = [root, root * 1.25, root * 1.5, root * 2];
  return notes.reduce(
    (sum, freq, index) =>
      sum + tri(freq * (1 + detune * (index % 2 === 0 ? 1 : -1)), t) * (0.3 - index * 0.05),
    0,
  );
};

add("lofiStudy", 8, (t, total, i) => {
  const hiss = makeSmooth(0.03)(i);
  const chord = lofiChord(110, t) * 0.2 * (0.7 + 0.3 * sin(0.5, t));
  const soft = sin(164.8, t) * 0.05;
  return (chord + soft + hiss * 0.5) * fade(t, total);
});

add("tapeDust", 8, (t, total, i) => {
  const crackle = Math.abs(noise(i)) > 0.985 ? noise(i * 3) * 0.25 : 0;
  const chord = lofiChord(130.8, t, 0.001) * 0.16;
  const tape = makeSmooth(0.008)(i) * 0.35;
  return (chord * (0.8 + 0.2 * sin(0.25, t)) + tape + crackle) * fade(t, total);
});

add("nightDesk", 8, (t, total, i) => {
  const beat = t % 1;
  const kick = beat < 0.14 ? Math.exp(-14 * beat) * sin(52, t) * 0.55 : 0;
  const hat = t % 0.5 < 0.05 ? makeSmooth(0.5)(i) * 0.9 : 0;
  const chord = lofiChord(98, t, 0.002) * 0.15;
  return (kick + hat * 0.2 + chord) * fade(t, total);
});

add("cassette", 8, (t, total, i) => {
  const hiss = makeSmooth(0.05)(i) * 0.5;
  const chord = lofiChord(146.8, t) * 0.14;
  const drop = Math.abs(noise(i + 21)) > 0.995 ? 0.1 : 0;
  return (chord + hiss * 0.6 + drop) * fade(t, total);
});

add("warmKeys", 8, (t, total) => {
  const notes = [261.6, 329.6, 392, 493.9];
  const step = Math.floor((t % 4) / 1) % notes.length;
  const age = (t % 4) % 1;
  const env = Math.exp(-1.6 * age) * 0.55 + 0.12;
  const freq = notes[step];
  const voice = sin(freq, t) * 0.5 + sin(freq * 2, t) * 0.12 + sin(freq * 3, t) * 0.05;
  return voice * env * 0.5 * fade(t, total);
});

/* --------------------------------- Soft --------------------------------- */

add("softPiano", 8, (t, total) => {
  const notes = [196, 246.9, 293.7, 392];
  const step = Math.floor((t % 4) / 1.2) % notes.length;
  const age = (t % 4) % 1.2;
  const env = Math.exp(-2 * age);
  const freq = notes[step];
  return 0.42 * (sin(freq, age) + sin(freq * 2, age) * 0.22 + sin(freq * 3, age) * 0.08) * env * fade(t, total);
});

add("gentlePad", 8, (t, total) => {
  const chord = [130.8, 196, 261.6, 329.6];
  const swell = breathe(t, total, 2);
  const body = chord.reduce((sum, freq) => sum + tri(freq, t) * 0.13 + sin(freq * 2, t) * 0.03, 0);
  return body * (0.45 + 0.55 * swell) * fade(t, total);
});

add("slowStrings", 8, (t, total) => {
  const chord = [110, 164.8, 220, 277.2];
  const wobble = 1 + 0.004 * sin(0.7, t);
  const body = chord.reduce(
    (sum, freq) => sum + tri(freq * wobble, t) * 0.1 + tri(freq * 1.004, t) * 0.08,
    0,
  );
  return body * (0.5 + 0.5 * breathe(t, total, 1)) * fade(t, total);
});

add("musicBox", 8, (t, total) => {
  const notes = [523.3, 659.3, 784, 1046.5, 784, 659.3];
  const step = Math.floor((t % 4) / 0.66) % notes.length;
  const age = (t % 4) % 0.66;
  const env = Math.exp(-5 * age);
  const freq = notes[step];
  return 0.34 * (sin(freq, age) + sin(freq * 3.02, age) * 0.18) * env * fade(t, total, 200);
});

add("breathe", 8, (t, total) => {
  const swell = breathe(t, total, 2);
  const pad = sin(174.6, t) * 0.16 + sin(261.6, t) * 0.1 + sin(349.2, t) * 0.06;
  return pad * (0.25 + 0.75 * swell) * fade(t, total);
});

/* -------------------------------- Nature -------------------------------- */

add("forestRain", 8, (t, total, i) => {
  const rain = makeSmooth(0.35)(i) * 0.55 + Math.abs(noise(i)) * 0.08;
  const leaves = Math.sin(TAU * 0.12 * t) * 0.05;
  return (rain * (0.7 + 0.3 * sin(0.11, t)) + leaves) * fade(t, total, 500);
});

add("oceanCalm", 8, (t, total, i) => {
  const swell = Math.pow(0.5 + 0.5 * Math.sin(TAU * (1 / total) * t - Math.PI / 2), 1.6);
  const wash = makeBrown()(i) * 0.5 + makeSmooth(0.12)(i) * 0.3;
  return wash * (0.3 + 0.7 * swell) * fade(t, total, 600);
});

add("crickets", 8, (t, total, i) => {
  const chirp = (t * 3.2) % 1;
  const gate = chirp < 0.12 ? 1 : 0;
  const tone = sin(4200 + 120 * sin(28, t), t) * 0.09;
  const night = makeSmooth(0.01)(i) * 0.35;
  return (tone * gate + night * 0.5) * fade(t, total, 500);
});

add("stream", 8, (t, total, i) => {
  const bubble = Math.abs(noise(i)) > 0.99 ? sin(900 + Math.abs(hash(i)) * 600, t) * 0.12 : 0;
  const water = makeSmooth(0.9)(i) * 0.7;
  return (water * 0.6 + bubble) * (0.8 + 0.2 * sin(0.4, t)) * fade(t, total, 400);
});

add("leaves", 8, (t, total, i) => {
  const gust = Math.pow(0.5 + 0.5 * Math.sin(TAU * (2 / total) * t), 2);
  const rustle = makeSmooth(0.55)(i) * 0.9;
  return rustle * (0.15 + 0.85 * gust) * fade(t, total, 500);
});

/* --------------------------------- Study -------------------------------- */

add("deepFocus", 8, (t, total) => {
  const pad = [98, 146.8, 196, 246.9].reduce((sum, freq) => sum + sin(freq, t) * 0.1, 0);
  const pulse = 0.75 + 0.25 * (t % 2 < 0.2 ? 1 : 0.4);
  return pad * pulse * fade(t, total);
});

add("whiteSoft", 8, (t, total, i) => {
  const hiss = makeSmooth(0.7)(i) * 0.55;
  const tone = sin(220, t) * 0.02;
  return (hiss + tone) * fade(t, total, 500);
});

add("brownNoise", 8, (t, total, i) => {
  const low = makeBrown()(i) * 0.5;
  const sub = sin(60, t) * 0.05;
  return (low + sub) * fade(t, total, 500);
});

add("binaural", 8, (t, total) => {
  const left = sin(200, t) * 0.14;
  const right = sin(210, t) * 0.14;
  const sway = 0.7 + 0.3 * breathe(t, total, 1);
  return (left + right) * sway * fade(t, total, 500);
});

add("glassRain", 8, (t, total, i) => {
  const tap = (t * 6) % 1;
  const drop = tap < 0.06 ? Math.exp(-40 * tap) * sin(1800 + Math.abs(hash(i)) * 900, t) * 0.2 : 0;
  const rain = makeSmooth(0.18)(i) * 0.4;
  return (rain + drop) * fade(t, total, 400);
});

for (const { id, seconds, sample } of tracks) {
  writeFileSync(join(OUT, `${id}.wav`), wav(seconds, sample));
}

console.log(`Wrote ${tracks.length} music tracks to ${OUT}`);
