/** Which animation clip a GLB monkey plays: pure, so it tests without Babylon (iss-6pxe6hg). */

export type Motion = "idle" | "walk" | "run" | "groom" | "sit" | "turnLeft" | "turnRight";

export interface MotionState {
  /** Ground speed, m/s. */
  speed: number;
  grounded: boolean;
  /** Punch, grooming a monkey. */
  grooming: boolean;
  /** A monkey Punch is grooming. */
  groomed: boolean;
  /** How fast it's turning, radians a second: positive turns right (clockwise from above). */
  turn?: number;
}

/**
 * Turning on the spot faster than this (rad/s) is a turn, not standing (a macaque steps round, head first).
 * The story turns Punch at 2.6 rad/s, the turn keys too.
 */
export const TURN_FROM = 0.6;

/** Faster than this is a run: Punch walks (3.6 m/s), friends hurrying after him run (4.2). */
export const RUN_FROM = 3.9;
/** Slower than this is standing still. */
export const STILL_BELOW = 0.4;

export function motionFor({ speed, grounded, grooming, groomed, turn = 0 }: MotionState): Motion {
  if (!grounded) return "run";
  if (speed >= RUN_FROM) return "run";
  if (speed >= STILL_BELOW) return "walk";
  if (!grooming && !groomed && Math.abs(turn) > TURN_FROM) return turn > 0 ? "turnRight" : "turnLeft";
  if (grooming) return "groom";
  return groomed ? "sit" : "idle";
}

/** The speed each locomotion clip was animated at, so feet don't slide: playback scales from it. */
const CLIP_SPEED: Partial<Record<Motion, number>> = { walk: 2.4, run: 4.2 };

/** How fast to play a clip: locomotion follows the ground speed (within reason), a turn steps with how fast it turns, the rest plays as authored. */
export function clipRate(motion: Motion, speed: number, turn = 0): number {
  if (motion === "turnLeft" || motion === "turnRight") return Math.min(0.9, 0.3 + Math.abs(turn) * 0.2); // short steps round on the spot
  const at = CLIP_SPEED[motion];
  return at ? Math.min(1.8, Math.max(0.6, speed / at)) : 1;
}

/**
 * How far a monkey bends into a turn (radians, shared along its spine, neck and head; its tail swings the
 * other way): a C-curve, head leading. Turning on the spot bends most; a walking turn, gently.
 */
export function turnBend(turn: number, speed: number): number {
  const amount = Math.max(-1, Math.min(1, turn / 2.6));
  return amount * (speed < STILL_BELOW ? 0.6 : 0.3);
}

/**
 * The stand-in monkey's clips (media/SK_Monkey_Stylized.glb, a CGTrader royalty-free model the user owns):
 * Idle1 stands on all fours, Idle sits and scratches, Idle3 sits looking about. It has no turn clips: a
 * turn steps with its walk, slowed, and `turnBend.ts` curves its body into the turn on top.
 */
export const STAND_IN_CLIPS: Record<Motion, string> = {
  idle: "Idle1",
  walk: "Walk",
  run: "Run",
  groom: "Idle",
  sit: "Idle3",
  turnLeft: "Walk",
  turnRight: "Walk",
};
