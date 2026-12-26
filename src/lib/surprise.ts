import { Platform } from "react-native";
import { MISSION_MAP } from "../missions/catalog";
import type { MissionId } from "../types";
import { shuffle } from "./time";

/**
 * Missions that need a phone sensor or the microphone. They cannot work in a
 * browser, so they are dropped from the surprise pool there.
 */
const SENSOR_MISSIONS: MissionId[] = ["shake", "walk", "scream"];

export function missionAvailable(id: MissionId): boolean {
  if (!MISSION_MAP[id]) return false;
  if (Platform.OS === "web" && SENSOR_MISSIONS.includes(id)) return false;
  return true;
}

/**
 * The surprise pool is the missions the alarm already has. A surprise ring
 * never swaps a mission the user picked for an unrelated game, so Tap Frenzy
 * always opens Tap Frenzy.
 */
export function surprisePool(selected: MissionId[]): MissionId[] {
  const pool = selected.filter((mission) => missionAvailable(mission));
  return Array.from(new Set(pool));
}

/**
 * Pick one mission at random from the alarm's own missions. It tries not to
 * repeat the last one, and it falls back to the first real mission.
 */
export function pickSurpriseMission(selected: MissionId[], avoid?: MissionId): MissionId {
  const pool = surprisePool(selected);
  if (pool.length === 0) return selected[0] ?? "math";
  const fresh = pool.filter((mission) => mission !== avoid);
  const usable = fresh.length > 0 ? fresh : pool;
  return shuffle(usable)[0];
}
