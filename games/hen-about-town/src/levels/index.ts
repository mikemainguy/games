import { level1 } from "./level-1";
import type { DeepPartial, Level } from "./types";

export type { Character, CharacterKind, DeepPartial, Errand, ItemKind, Level, Spot } from "./types";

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

/** A level's mistakes, as messages: names errands can't find, a missing story. Empty if it's fine. */
export function levelProblems(level: Level): string[] {
  const ids = level.characters.map((c) => c.id);
  const problems = [
    ...ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `two characters are called "${id}"`),
    ...(ids.includes("coop") ? [`"coop" is Mabel's home: call the character something else`] : []),
    ...level.errands.filter((e) => e.to !== "coop" && !ids.includes(e.to)).map((e) => `an errand goes to "${e.to}", but no character has that id`),
  ];
  if (level.errands.length === 0) problems.push("there are no errands");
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
