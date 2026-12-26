/**
 * A small content check that runs with plain Node:
 *
 *   node scripts/check_content.mjs
 *
 * It catches the bugs that a type checker cannot see:
 *  - a mission id with no game, or a game with no id
 *  - a sound with no audio file, or an audio file with no entry
 *  - a curated category with fewer than 10 tracks or not 3 free tracks
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const failures = [];

// ---------------------------------------------------------------- missions --
const types = read("src/types.ts");
const union = types.match(/export type MissionId =([\s\S]*?);/);
const ids = union
  ? [...union[1].matchAll(/"([a-zA-Z]+)"/g)].map((match) => match[1])
  : [];
const catalog = read("src/missions/catalog.ts");
const catalogIds = [...catalog.matchAll(/\n    id: "([a-zA-Z]+)",/g)].map((match) => match[1]);
const games = read("src/games/index.tsx");
const caseIds = [...games.matchAll(/case "([a-zA-Z]+)":/g)].map((match) => match[1]);

for (const id of ids) {
  if (!catalogIds.includes(id)) failures.push(`mission ${id} has no catalog entry`);
  if (!caseIds.includes(id)) failures.push(`mission ${id} has no game in games/index.tsx`);
}
for (const id of caseIds) {
  if (!ids.includes(id)) failures.push(`game ${id} does not exist in MissionId`);
}
if (ids.length !== 17) failures.push(`expected 17 missions, found ${ids.length}`);

// ------------------------------------------------------------------ sounds --
const sounds = read("src/lib/sounds.ts");
const entries = [...sounds.matchAll(/\{ id: "([a-zA-Z]+)", name: "([^"]+)", hint: "[^"]+", category: "([^"]+)"(, pro: true)? \}/g)];
const sourceIds = [...sounds.matchAll(/\n  ([a-zA-Z]+): require\("\.\.\/\.\.\/assets\/sounds\/([a-zA-Z]+)\.wav"\)/g)].map(
  (match) => match[1],
);
const byCategory = new Map();
for (const entry of entries) {
  const [, id, name, category, pro] = entry;
  if (!sourceIds.includes(id)) failures.push(`sound ${id} (${name}) has no audio file`);
  const list = byCategory.get(category) ?? [];
  list.push({ id, free: !pro });
  byCategory.set(category, list);
}

for (const [category, list] of byCategory) {
  if (list.length < 10) failures.push(`category ${category} has only ${list.length} tracks`);
  const free = list.filter((item) => item.free).length;
  if (free !== 3) failures.push(`category ${category} has ${free} free tracks, expected 3`);
}

for (const id of sourceIds) {
  if (!entries.some((entry) => entry[1] === id)) failures.push(`audio file ${id}.wav has no sound entry`);
  if (!fs.existsSync(path.join(root, `assets/sounds/${id}.wav`))) {
    failures.push(`missing asset assets/sounds/${id}.wav`);
  }
  if (!fs.existsSync(path.join(root, `modules/restuder-alarm/android/src/main/res/raw/${id.toLowerCase()}.ogg`))) {
    failures.push(`missing native resource ${id.toLowerCase()}.ogg`);
  }
}

console.log(`missions: ${ids.length}, sounds: ${entries.length}, categories: ${byCategory.size}`);
if (failures.length > 0) {
  console.error("\nContent check failed:");
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log("Content check passed.");
