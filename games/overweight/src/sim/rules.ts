/** Pure rules: plain numbers in, decisions out. No Babylon, so they test in isolation. */
import type { Rng } from "@g/core";

export const TICKS_PER_SECOND = 60;
/** The wrapping machine's comic boxing-up lasts this long before the room starts again. */
export const WRAP_TICKS = 150;
/** A cleared room holds a moment before the next one. */
export const CLEARED_TICKS = 90;
/** A splash in the cocoa: a shorter pause, then the room again. */
export const SPLASH_TICKS = 90;

/** Seconds left on a room's clock after `ticks` of play (never below zero). */
export function secondsLeft(seconds: number, ticks: number): number {
  return Math.max(0, seconds - ticks / TICKS_PER_SECOND);
}

/** The clock reads m:ss, rounding up so it shows 0:00 only when time's up. */
export function clockText(secondsLeftNow: number): string {
  const s = Math.ceil(secondsLeftNow);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The scale's verdict on a reading: in the green, or which way it's off. Positive angles mean the pallet is light. */
export function weighVerdict(angle: number, target: number, band: number): "right" | "light" | "heavy" {
  const off = angle - target;
  if (Math.abs(off) <= band) return "right";
  return off > 0 ? "light" : "heavy";
}

/** A copy of `items` in a seeded random order (Fisher–Yates). */
export function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
