/**
 * Builds every alarm sound as a small WAV file, so the app ships with its own
 * audio and needs no downloads at runtime.
 * Run: node scripts/make-sounds.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RATE = 16000;
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "sounds");
mkdirSync(OUT, { recursive: true });

const TAU = Math.PI * 2;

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
    buffer.writeInt16LE(Math.round(value * 31000), 44 + i * 2);
  }
  return buffer;
}

const sin = (freq, t) => Math.sin(TAU * freq * t);
const sq = (freq, t) => (Math.sin(TAU * freq * t) >= 0 ? 1 : -1);
const saw = (freq, t) => 2 * ((freq * t) % 1) - 1;
const tri = (freq, t) => 1 - 4 * Math.abs(((freq * t) % 1) - 0.5);
const hash = (i) => (Math.sin(i * 12.9898 + 4.1414) * 43758.5453) % 1;
const noise = (i) => hash(i) * 2 - 1;

const edgeFade = (t, total, ms = 40) => {
  const fade = ms / 1000;
  return Math.max(0, Math.min(1, Math.min(t / fade, (total - t) / fade)));
};

/** Envelope for a repeated hit: attack then decay inside a beat. */
const hit = (phase, length) => (phase > length ? 0 : Math.sin((Math.PI * phase) / length));

const sounds = [];

const add = (id, seconds, sample) => sounds.push({ id, seconds, sample });

/* ------------------------------- Alarms -------------------------------- */

add("siren", 6, (t, total) => {
  const phase = TAU * (640 * t + (420 / (TAU * 0.8)) * (1 - Math.cos(TAU * 0.8 * t)));
  return 0.32 * Math.sign(Math.sin(phase)) * edgeFade(t, total);
});

add("beeps", 6, (t, total) => {
  const cycle = t % 1.4;
  if (cycle > 0.95) return 0;
  const beat = cycle % 0.32;
  if (beat > 0.2) return 0;
  return 0.4 * sin(1180, t) * Math.sin((Math.PI * beat) / 0.2) * edgeFade(t, total);
});

add("chime", 6, (t, total) => {
  const cycle = t % 4;
  const notes = [1046.5, 1318.5, 1568, 2093];
  let sum = 0;
  notes.forEach((freq, index) => {
    const start = index * 0.42;
    if (cycle < start) return;
    const age = cycle - start;
    sum += Math.exp(-2.2 * age) * (sin(freq, age) * 0.6 + sin(freq * 2.01, age) * 0.18);
  });
  return 0.3 * sum * edgeFade(t, total);
});

add("dawn", 7, (t, total) => {
  const rise = Math.min(1, t / 2.5) * 0.8 + 0.2;
  const pulse = 0.55 + 0.45 * Math.sin(TAU * 0.5 * t);
  const note = sin(392, t) * 0.5 + sin(587.3, t) * 0.3;
  const shimmer = sin(880, t + Math.sin(TAU * 0.25 * t)) * 0.15;
  return 0.28 * (note + shimmer) * rise * pulse * edgeFade(t, total);
});

add("klaxon", 5, (t, total) => {
  const cycle = t % 0.6;
  const freq = cycle < 0.3 ? 720 : 520;
  const env = hit(cycle % 0.3, 0.26);
  return 0.3 * (sq(freq, t) * 0.6 + saw(freq / 2, t) * 0.4) * env * edgeFade(t, total);
});

add("buzzer", 5, (t, total) => {
  const gate = t % 0.42 < 0.26 ? 1 : 0;
  const buzz = saw(150, t) * 0.6 + sq(300, t) * 0.4;
  return 0.3 * buzz * gate * edgeFade(t, total);
});

add("pulse", 5, (t, total) => {
  const phase = t % 0.8;
  const main = phase < 0.14 ? hit(phase, 0.14) * sin(900, t) : 0;
  const echoPhase = (t + 0.22) % 0.8;
  const echo = echoPhase < 0.14 ? hit(echoPhase, 0.14) * sin(900, t) * 0.35 : 0;
  return 0.4 * (main + echo) * edgeFade(t, total);
});

add("rampage", 5, (t, total) => {
  const notes = [392, 466, 523, 622, 784, 622, 523, 466];
  const step = Math.floor((t % 2) / 0.25) % notes.length;
  const freq = notes[step];
  const env = hit((t % 0.25), 0.22);
  return 0.3 * (sq(freq, t) * 0.55 + saw(freq * 0.5, t) * 0.45) * env * edgeFade(t, total);
});

/* ------------------------------ Trending ------------------------------- */

add("phonk", 6, (t, total) => {
  const beat = t % 0.5;
  const kick = beat < 0.12 ? Math.exp(-18 * beat) * sin(58 - 40 * beat, t) * 0.9 : 0;
  const hat = t % 0.25 < 0.035 ? noise(Math.floor(t * RATE)) * 0.25 * Math.exp(-30 * (t % 0.25)) : 0;
  const cow = t % 1 < 0.18 ? hit(t % 0.18, 0.16) * (sin(880, t) + sin(1320, t) * 0.4) * 0.2 : 0;
  const bass = saw(110, t) * 0.12;
  return (kick + hat + cow + bass) * edgeFade(t, total);
});

add("neon", 6, (t, total) => {
  const notes = [523, 659, 784, 1046, 784, 659];
  const step = Math.floor((t % 2.25) / 0.1875) % notes.length;
  const env = hit(t % 0.1875, 0.17);
  const lead = saw(notes[step], t) * 0.3 + sq(notes[step] * 2, t) * 0.08;
  const bass = sq(130, t) * 0.12;
  return (lead * env + bass) * edgeFade(t, total);
});

add("hyper", 5, (t, total) => {
  const chord = [523, 659, 784];
  const env = hit(t % 0.24, 0.2);
  const stab = chord.reduce((sum, freq) => sum + sq(freq, t) * 0.22, 0);
  return (stab * env + sin(1046, t) * 0.08) * edgeFade(t, total);
});

add("lofi", 7, (t, total) => {
  const chord = [261.6, 329.6, 392];
  const tremolo = 0.7 + 0.3 * Math.sin(TAU * 0.6 * t);
  const warm = chord.reduce((sum, freq) => sum + tri(freq, t) * 0.22, 0);
  const vinyl = noise(Math.floor(t * RATE)) * 0.04;
  return (warm * tremolo + vinyl) * edgeFade(t, total, 200);
});

add("synthwave", 6, (t, total) => {
  const notes = [220, 277, 330, 440];
  const step = Math.floor((t % 1.6) / 0.2) % notes.length;
  const arp = saw(notes[step], t) * 0.22;
  const bass = sq(110, t) * 0.14;
  return (arp + bass) * edgeFade(t, total);
});

add("drop", 5, (t, total) => {
  const progress = (t % 2.5) / 2.5;
  const freq = 420 - 360 * progress;
  const sweep = saw(freq, t) * 0.3;
  const noiseSweep = noise(Math.floor(t * RATE)) * 0.12 * (1 - progress);
  return (sweep + noiseSweep) * edgeFade(t, total);
});

add("glitch", 5, (t, total) => {
  const slot = Math.floor(t * 14);
  const freq = 180 + (Math.abs(hash(slot)) % 900);
  const gate = hash(slot * 3.3) > -0.2 ? 1 : 0;
  const bit = (t * 14) % 1 < 0.7 ? 1 : 0;
  return 0.26 * sq(freq, t) * gate * bit * edgeFade(t, total);
});

add("arcade", 5, (t, total) => {
  const notes = [523, 587, 659, 784, 880, 1046, 880, 784];
  const step = Math.floor((t % 1.6) / 0.1) % notes.length;
  const env = hit(t % 0.1, 0.09);
  return 0.26 * sq(notes[step], t) * env * edgeFade(t, total);
});

/* -------------------------------- Memes -------------------------------- */

add("airhorn", 5, (t, total) => {
  const blast = t % 0.9 < 0.55 ? 1 : 0;
  const wobble = 1 + 0.02 * Math.sin(TAU * 6 * t);
  const tone = saw(420 * wobble, t) * 0.35 + saw(421 * wobble, t) * 0.25 + saw(210, t) * 0.15;
  return 0.8 * tone * blast * edgeFade(t, total);
});

add("nokia", 5, (t, total) => {
  const pattern = [659, 587, 523, 587, 659, 659, 659];
  const step = Math.floor((t % 2.1) / 0.15) % pattern.length;
  const env = hit(t % 0.15, 0.13);
  return 0.3 * sq(pattern[step], t) * env * edgeFade(t, total);
});

add("duck", 5, (t, total) => {
  const cycle = t % 0.7;
  if (cycle > 0.34) return 0;
  const wobble = 420 - 120 * Math.sin(TAU * 22 * cycle);
  const env = hit(cycle, 0.32);
  return 0.42 * saw(wobble, cycle) * env * edgeFade(t, total);
});

add("boing", 5, (t, total) => {
  const cycle = t % 1.2;
  const freq = 330 * Math.exp(-1.6 * cycle) + 90;
  const env = Math.exp(-2.4 * cycle);
  return 0.42 * sin(freq, cycle) * env * edgeFade(t, total);
});

add("fail", 5, (t, total) => {
  const cycle = t % 1.5;
  const freq = 300 * Math.exp(-0.7 * cycle) + 110;
  const wah = 0.6 + 0.4 * Math.sin(TAU * 5 * cycle);
  const env = cycle < 1.3 ? Math.exp(-1.1 * cycle) : 0;
  return 0.4 * (saw(freq, cycle) * 0.7 + sq(freq / 2, cycle) * 0.3) * wah * env * edgeFade(t, total);
});

add("robot", 5, (t, total) => {
  const carrier = sq(160, t);
  const ring = sin(37, t);
  const gate = t % 0.5 < 0.32 ? 1 : 0;
  return 0.32 * carrier * ring * gate * edgeFade(t, total);
});

/* -------------------------------- Calm --------------------------------- */

add("marimba", 7, (t, total) => {
  const notes = [523, 659, 784, 659, 523, 392];
  const step = Math.floor((t % 3) / 0.5) % notes.length;
  const age = (t % 3) % 0.5;
  const env = Math.exp(-5 * age);
  const freq = notes[step];
  return 0.3 * (sin(freq, t) + sin(freq * 4, t) * 0.25) * env * edgeFade(t, total, 120);
});

add("harp", 7, (t, total) => {
  const notes = [392, 494, 587, 784, 988, 784, 587, 494];
  const step = Math.floor((t % 4) / 0.28) % notes.length;
  const age = (t % 4) % 0.28;
  const env = Math.exp(-4 * age);
  const freq = notes[step];
  return 0.26 * (tri(freq, t) * 0.7 + sin(freq * 2, t) * 0.2) * env * edgeFade(t, total, 120);
});

add("birds", 7, (t, total) => {
  const cycle = t % 1.4;
  const chirp = cycle < 0.7 ? Math.sin(TAU * (2400 + 900 * Math.sin(TAU * 9 * cycle)) * cycle) : 0;
  const env = cycle < 0.7 ? Math.exp(-3 * cycle) : 0;
  const air = noise(Math.floor(t * RATE)) * 0.02;
  return (0.22 * chirp * env + air) * edgeFade(t, total, 150);
});

add("rain", 7, (t, total) => {
  const flutter = 0.8 + 0.2 * Math.sin(TAU * 0.9 * t);
  const drops = Math.abs(noise(Math.floor(t * RATE))) * 0.25;
  return (drops * flutter + noise(Math.floor(t * RATE) + 7) * 0.06) * edgeFade(t, total, 200);
});

add("waves", 8, (t, total) => {
  const swell = 0.5 + 0.5 * Math.sin(TAU * 0.18 * t);
  const body = noise(Math.floor(t * RATE)) * 0.18 + noise(Math.floor(t * RATE) + 13) * 0.12;
  return body * (0.35 + 0.65 * swell) * edgeFade(t, total, 300);
});

add("softbell", 7, (t, total) => {
  const cycle = t % 2;
  const age = cycle;
  const env = Math.exp(-1.4 * age);
  return 0.3 * (sin(660, age) + sin(1320, age) * 0.3 + sin(1980, age) * 0.12) * env * edgeFade(t, total, 150);
});

add("piano", 7, (t, total) => {
  const notes = [261.6, 329.6, 392, 523.3];
  const step = Math.floor((t % 2.4) / 0.6) % notes.length;
  const age = (t % 2.4) % 0.6;
  const env = Math.exp(-3.2 * age);
  const freq = notes[step];
  return (
    0.3 *
    (sin(freq, t) * 0.7 + sin(freq * 2, t) * 0.2 + sin(freq * 3, t) * 0.08) *
    env *
    edgeFade(t, total, 120)
  );
});

add("wind", 8, (t, total) => {
  const gust = 0.4 + 0.6 * Math.abs(Math.sin(TAU * 0.12 * t));
  const low = noise(Math.floor(t * RATE)) * 0.1 + noise(Math.floor(t * RATE / 8)) * 0.16;
  return low * gust * edgeFade(t, total, 300);
});

for (const { id, seconds, sample } of sounds) {
  writeFileSync(join(OUT, `${id}.wav`), wav(seconds, sample));
}

console.log(`Wrote ${sounds.length} sounds to ${OUT}`);
