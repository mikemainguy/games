import { level1 } from "./level-1";
import type { DeepPartial, Level } from "./types";

export type { Character, CharacterKind, DeepPartial, ItemKind, ItemSpec, Level, Spot } from "./types";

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
    if (typeof item.from === "string" && item.from !== "mabel" && !places.includes(item.from)) problems.push(`${item.id} starts with "${item.from}", but no character has that id`);
    if (Array.isArray(item.from) && item.from.length === 0) problems.push(`${item.id} starts at one of no spots`);
    if (typeof item.to === "string" && !places.includes(item.to)) problems.push(`${item.id} goes to "${item.to}", but no character has that id`);
    if (item.after !== undefined && !items.slice(0, i).includes(item.after)) problems.push(`${item.id} waits after "${item.after}", which isn't an item listed before it`);
    if (item.after !== undefined && item.from === "mabel") problems.push(`${item.id} starts in Mabel's beak, so it can't wait after another`);
  });
  if (level.items.filter((i) => i.from === "mabel").length > 1) problems.push("only one item can start in Mabel's beak");
  if (level.items.length === 0) problems.push("there are no items");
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
