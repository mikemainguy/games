import type { Phase } from "../sim/world";

export interface LevelChoice {
  /** The level being played, from 0. */
  current: number;
  phase: Phase;
  /** How many levels are unlocked. */
  unlocked: number;
}

/**
 * Which level a key press loads, or undefined to ignore it: R restarts this level,
 * Enter goes to the next once this one is won, and 1–9 pick any unlocked level.
 */
export function levelForKey(key: string, { current, phase, unlocked }: LevelChoice): number | undefined {
  const k = key.toLowerCase();
  if (k === "r") return current;
  if (k === "enter") return phase === "won" && current + 1 < unlocked ? current + 1 : undefined;
  if (/^[1-9]$/.test(k)) {
    const level = Number(k) - 1;
    return level < unlocked ? level : undefined;
  }
  return undefined;
}
