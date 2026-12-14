import type { Motion } from "./animalModel";

/** Slower than this (m/s) she stands. */
export const STILL_BELOW = 0.35;
/** The hen file's walk was animated at about this speed (m/s): playback follows her ground speed, so her feet don't slide. */
export const WALK_CLIP_SPEED = 1.4;

export interface HenState {
  speed: number;
  grounded: boolean;
  dazed: boolean;
  /** Turning on the spot (rad/s): she steps round. */
  turn?: number;
}

/** Which of her clips plays: dazed, she shakes it off; in the air, her run (with flapping wings on top); else walk or stand. */
export function henMotion({ speed, grounded, dazed, turn = 0 }: HenState): Motion {
  if (dazed) return "hit";
  if (!grounded) return "air";
  return speed >= STILL_BELOW || Math.abs(turn) > 0.6 ? "walk" : "idle";
}

/** How fast to play a clip: walking follows her speed (within reason); the rest as animated. */
export function clipRate(motion: Motion, speed: number): number {
  if (motion !== "walk") return 1;
  return Math.min(2.4, Math.max(0.7, speed / WALK_CLIP_SPEED));
}

/** How far her wings are raised (radians) `ms` after a flap: up fast, then down, over about a quarter second. */
export function wingLift(ms: number): number {
  if (ms < 0 || ms > 260) return 0;
  return Math.sin((ms / 260) * Math.PI) * 1.0;
}

/** Gliding, her wings stay out a little, rippling. */
export const glideLift = (ms: number) => 0.55 + Math.sin(ms / 70) * 0.08;
