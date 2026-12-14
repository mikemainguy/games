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
  /** Flapped a moment ago (`FLAP_MS`). */
  flapping?: boolean;
  /** Something in her beak: standing, she looks about instead of pecking. */
  carrying?: boolean;
}

/** A flap's wingbeats show this long (ms): her Flap clip, about two beats at `FLAP_RATE`. */
export const FLAP_MS = 420;
/** Her Flap clip is a beat in a third of a second (scripts/hen.py): this plays it faster, like a hen's. */
export const FLAP_RATE = 1.6;

/** Which of her clips plays: dazed, she shakes it off; just flapped, wingbeats; in the air, she glides; else walk, or stand (head up with something in her beak). */
export function henMotion({ speed, grounded, dazed, turn = 0, flapping = false, carrying = false }: HenState): Motion {
  if (dazed) return "hit";
  if (flapping) return "flap";
  if (!grounded) return "air";
  if (speed >= STILL_BELOW || Math.abs(turn) > 0.6) return "walk";
  return carrying ? "carry" : "idle";
}

/** How fast to play a clip: walking follows her speed (within reason); the rest as animated. */
export function clipRate(motion: Motion, speed: number): number {
  if (motion === "flap") return FLAP_RATE;
  if (motion !== "walk") return 1;
  return Math.min(2.4, Math.max(0.7, speed / WALK_CLIP_SPEED));
}
