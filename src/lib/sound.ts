import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { soundSource } from "./sounds";
import type { SoundId } from "../types";

let player: AudioPlayer | null = null;
let rampTimer: ReturnType<typeof setInterval> | null = null;
/** Timer that stops a short preview. Cleared on every new sound. */
let previewTimer: ReturnType<typeof setTimeout> | null = null;
/** Saved level, so a mission can mute the alarm for a moment. */
let savedVolume: number | null = null;

async function prepare(loud: boolean): Promise<void> {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      // "Loud" keeps the alarm at full level and stops other audio.
      interruptionMode: loud ? "doNotMix" : "mixWithOthers",
    });
  } catch {
    // Not every platform supports every audio mode option.
  }
}

function clearTimers(): void {
  if (rampTimer) {
    clearInterval(rampTimer);
    rampTimer = null;
  }
  if (previewTimer) {
    clearTimeout(previewTimer);
    previewTimer = null;
  }
}

export async function startSound(sound: SoundId, ramp: boolean, loud = false): Promise<void> {
  await prepare(loud);
  stopSound();
  const source = soundSource(sound);
  if (source === null) return;
  try {
    const next = createAudioPlayer(source);
    next.loop = true;
    next.volume = loud ? 1 : ramp ? 0.12 : 0.9;
    next.play();
    player = next;
    if (ramp && !loud) {
      let level = 0.12;
      rampTimer = setInterval(() => {
        level = Math.min(1, level + 0.06);
        if (player) player.volume = level;
        if (level >= 1 && rampTimer) {
          clearInterval(rampTimer);
          rampTimer = null;
        }
      }, 900);
    }
  } catch {
    // Audio can fail if the device is busy. The ringing screen still shows.
  }
}

/**
 * Soft looping background music for the timer. It plays quieter than an alarm
 * and keeps going until the user stops it.
 */
export async function startAmbient(sound: SoundId): Promise<void> {
  await prepare(false);
  stopSound();
  const source = soundSource(sound);
  if (source === null) return;
  try {
    const next = createAudioPlayer(source);
    next.loop = true;
    next.volume = 0.45;
    next.play();
    player = next;
  } catch {
    // Ignore a busy audio session.
  }
}

/** Mute the alarm for a moment, for example while the mic listens. */
export function muteSound(): void {
  if (!player) return;
  if (savedVolume === null) savedVolume = player.volume;
  try {
    player.volume = 0;
  } catch {
    // Player was already released.
  }
}

/** Put the alarm back at the level it had before `muteSound`. */
export function unmuteSound(): void {
  const level = savedVolume;
  savedVolume = null;
  if (!player || level === null) return;
  try {
    player.volume = level;
  } catch {
    // Player was already released.
  }
}

export function stopSound(): void {
  clearTimers();
  savedVolume = null;
  const current = player;
  player = null;
  if (!current) return;
  try {
    current.pause();
    current.remove();
  } catch {
    // Player was already released.
  }
}

/**
 * Play a few seconds of a sound. Each call replaces the last one, so a quick
 * tap on two sounds does not cut the second one short.
 */
export async function previewSound(sound: SoundId): Promise<void> {
  await startSound(sound, false, false);
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = setTimeout(() => {
    previewTimer = null;
    stopSound();
  }, 3200);
}
