import { level1 } from "./level-1";
import { BUILDING_KINDS } from "./buildingKinds";
import type { Building, DeepPartial, Level, Spot } from "./types";

export type { Building, Character, CharacterKind, DeepPartial, ItemKind, ItemSpec, Level, Spot, Tree } from "./types";

/** Every day, in order. Add one by copying level-1.ts and listing it here. */
export const LEVELS: readonly Level[] = [level1];

/** Which day the URL asks for (`?level=2`), counted from 1; anything else is day 1. */
export function levelNumber(search: string, count = LEVELS.length): number {
  const n = Number(new URLSearchParams(search).get("level"));
  return Number.isInteger(n) && n >= 1 && n <= count ? n : 1;
}

/** The URL's query for the next day, keeping the rest of it (`?physics`, `?seed`…); none after the last day. */
export function nextLevelSearch(search: string, count = LEVELS.length): string | undefined {
  const next = levelNumber(search, count) + 1;
  if (next > count) return undefined;
  const url = new URLSearchParams(search);
  url.set("level", String(next));
  return `?${url}`;
}

/** A level's mistakes, as messages: names that point at nobody, a missing story. Empty if it's fine. */
export function levelProblems(level: Level): string[] {
  const ids = level.characters.map((c) => c.id);
  const places = [...ids, "coop"];
  const items = level.items.map((i) => i.id);
  const twice = (list: string[]) => list.filter((id, i) => list.indexOf(id) !== i);
  const problems = [
    ...twice(ids).map((id) => `two characters are called "${id}"`),
    ...(ids.includes("coop") ? [`"coop" is Mabel's home: call the character something else`] : []),
    ...twice(items).map((id) => `two items are called "${id}"`),
  ];
  level.items.forEach((item, i) => {
    for (const from of [item.from].flat()) {
      if (typeof from === "string" && from !== "mabel" && !places.includes(from)) problems.push(`${item.id} starts with "${from}", but no character has that id`);
    }
    if (Array.isArray(item.from) && item.from.length === 0) problems.push(`${item.id} starts at one of no spots`);
    if (Array.isArray(item.from) && item.from.includes("mabel")) problems.push(`${item.id} can't start in Mabel's beak only on some days: "mabel" goes on its own`);
    if (typeof item.to === "string" && !places.includes(item.to)) problems.push(`${item.id} goes to "${item.to}", but no character has that id`);
    if (item.after !== undefined && !items.slice(0, i).includes(item.after)) problems.push(`${item.id} waits after "${item.after}", which isn't an item listed before it`);
    if (item.after !== undefined && item.from === "mabel") problems.push(`${item.id} starts in Mabel's beak, so it can't wait after another`);
  });
  if (level.items.filter((i) => i.from === "mabel").length > 1) problems.push("only one item can start in Mabel's beak");
  if (level.items.length === 0) problems.push("there are no items");
  return [...problems, ...buildingProblems(level)];
}

/** A building's footprint: its size turned its way (a multiple of 90 degrees), round its middle. */
export function footprint({ kind, at, facing = 180 }: Building) {
  const { w, d } = BUILDING_KINDS[kind];
  const [across, deep] = facing % 180 === 0 ? [w, d] : [d, w];
  return { x0: at.x - across / 2, x1: at.x + across / 2, z0: at.z - deep / 2, z1: at.z + deep / 2 };
}

/** Buildings turned other than square, on top of each other, or standing on someone's spot (with a step to spare); trees growing through a building or on someone's spot. */
function buildingProblems(level: Level): string[] {
  const problems: string[] = [];
  const feet = level.buildings.map(footprint);
  const spots: [string, Spot][] = [
    ["Mabel's start", level.start],
    ["the coop door", level.coop],
    ...level.characters.map((c): [string, Spot] => [c.name, c.at]),
    ...level.chicks.map((s, i): [string, Spot] => [`chick ${i + 1}`, s]),
    ...(level.feathers ?? []).map((s, i): [string, Spot] => [`feather ${i + 1}`, s]),
    ...level.items.flatMap((it) => [it.from, it.to].flat().filter((s): s is Spot => typeof s === "object").map((s): [string, Spot] => [it.id, s])),
  ];
  level.buildings.forEach((b, i) => {
    const f = feet[i]!;
    if ((b.facing ?? 180) % 90 !== 0) problems.push(`${b.name} faces ${b.facing}: buildings face north, east, south or west`);
    feet.slice(0, i).forEach((g, j) => {
      if (f.x0 < g.x1 && g.x0 < f.x1 && f.z0 < g.z1 && g.z0 < f.z1) problems.push(`${b.name} stands on ${level.buildings[j]!.name}`);
    });
    for (const [who, s] of spots) if (s.x > f.x0 - 1 && s.x < f.x1 + 1 && s.z > f.z0 - 1 && s.z < f.z1 + 1) problems.push(`${who} is inside ${b.name}`);
  });
  (level.trees ?? []).forEach((t, i) => {
    const name = `tree ${i + 1} (${t.kind})`;
    if (t.scale !== undefined && !(t.scale > 0)) problems.push(`${name} has scale ${t.scale}: it must be more than 0`);
    level.buildings.forEach((b, j) => {
      const f = feet[j]!;
      if (t.at.x > f.x0 - 0.5 && t.at.x < f.x1 + 0.5 && t.at.z > f.z0 - 0.5 && t.at.z < f.z1 + 0.5) problems.push(`${name} grows through ${b.name}`);
    });
    for (const [who, s] of spots) if (Math.hypot(s.x - t.at.x, s.z - t.at.z) < 1) problems.push(`${who} is in ${name}'s trunk`);
  });
  return problems;
}

/** `base` with `over`'s values in place of its own, object by object (arrays are replaced whole). */
export function withOverrides<T>(base: T, over: DeepPartial<T> | undefined): T {
  if (over === undefined) return base;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(over as Record<string, unknown>)) {
    const was = out[key];
    const nested = value !== null && typeof value === "object" && !Array.isArray(value) && was !== null && typeof was === "object" && !Array.isArray(was);
    out[key] = nested ? withOverrides(was, value as DeepPartial<typeof was>) : value;
  }
  return out as T;
}

/** The day being played, from the page's URL (day 1 in tests). A level with mistakes stops the game, saying what's wrong. */
export const LEVEL_NUMBER = levelNumber(globalThis.location?.search ?? "");
export const LEVEL: Level = LEVELS[LEVEL_NUMBER - 1]!;
const problems = levelProblems(LEVEL);
if (problems.length > 0) throw new Error(`Level ${LEVEL_NUMBER}: ${problems.join("; ")}.`);
