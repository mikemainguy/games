/** Which animation clip a GLB monkey plays: pure, so it tests without Babylon (iss-6pxe6hg). */

export type Motion = "idle" | "walk" | "run" | "groom" | "sit";

export interface MotionState {
  /** Ground speed, m/s. */
  speed: number;
  grounded: boolean;
  /** Punch, grooming a monkey. */
  grooming: boolean;
  /** A monkey Punch is grooming. */
  groomed: boolean;
}

/** Faster than this is a run: Punch walks (3.6 m/s), friends hurrying after him run (4.2). */
export const RUN_FROM = 3.9;
/** Slower than this is standing still. */
export const STILL_BELOW = 0.4;

export function motionFor({ speed, grounded, grooming, groomed }: MotionState): Motion {
  if (!grounded) return "run";
  if (speed >= RUN_FROM) return "run";
  if (speed >= STILL_BELOW) return "walk";
  if (grooming) return "groom";
  return groomed ? "sit" : "idle";
}

/** The speed each locomotion clip was animated at, so feet don't slide: playback scales from it. */
const CLIP_SPEED: Partial<Record<Motion, number>> = { walk: 2.4, run: 4.2 };

/** How fast to play a clip: locomotion follows the ground speed (within reason), the rest plays as authored. */
export function clipRate(motion: Motion, speed: number): number {
  const at = CLIP_SPEED[motion];
  return at ? Math.min(1.8, Math.max(0.6, speed / at)) : 1;
}

/**
 * The stand-in monkey's clips (media/SK_Monkey_Stylized.glb, a CGTrader royalty-free model the user owns):
 * Idle1 stands on all fours, Idle sits and scratches, Idle3 sits looking about.
 */
export const STAND_IN_CLIPS: Record<Motion, string> = { idle: "Idle1", walk: "Walk", run: "Run", groom: "Idle", sit: "Idle3" };
