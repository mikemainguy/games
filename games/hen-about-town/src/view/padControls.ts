import type { DualSenseState } from "../input/dualsense";
import type { Input } from "../sim/input";
import { SETTINGS } from "../settings";

/**
 * Hen About Town on a controller (input/dualsense.ts reads it). The left stick or D-pad turns and walks her
 * as the arrows do, the stick by how far it's pushed; × flaps (hold to glide); the right stick turns the camera
 * about her and R3 puts it back behind her; Options pauses, and × or Options starts a day.
 */

/** How fast the right stick turns the camera, radians a second at full tilt: across and up-and-down. */
export const LOOK_RATE = SETTINGS.controls.lookRate;
/** A rumble for a bump: strong, weak (0–1) and how long (ms). */
export const BUMP_RUMBLE = SETTINGS.controls.bumpRumble;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/** Her turn-and-walk keys from the pad: x turns (right is +1), z walks (forward is +1). `flaps` false ignores ×. */
export function padKeys(pad: DualSenseState, flaps = true): Input {
  const dpad = { x: (pad.held.has("right") ? 1 : 0) - (pad.held.has("left") ? 1 : 0), z: (pad.held.has("up") ? 1 : 0) - (pad.held.has("down") ? 1 : 0) };
  return { x: clamp(pad.left.x + dpad.x), z: clamp(-pad.left.y + dpad.z), flap: flaps && pad.held.has("cross") };
}

/** Keys and pad together: either walks her, either flaps. */
export const mergeKeys = (a: Input, b: Input): Input => ({ x: clamp(a.x + b.x), z: clamp(a.z + b.z), flap: a.flap || b.flap });

/** How far the right stick turns the camera this frame (radians): as in most games, right looks right and up looks up. */
export function padLook(pad: DualSenseState, ms: number): { yaw: number; pitch: number } {
  const s = ms / 1000;
  return { yaw: -pad.right.x * LOOK_RATE.yaw * s, pitch: -pad.right.y * LOOK_RATE.pitch * s };
}

/** Where the game is, for what a menu press means. */
export interface Session {
  started: boolean;
  done: boolean;
  paused: boolean;
}
export type PadAction = "begin" | "again" | "pause" | "resume";

/**
 * What this frame's presses do to the game: × or Options starts a day (and another, when it's done); Options
 * pauses and resumes, and × resumes too.
 */
export function padAction(pad: DualSenseState, { started, done, paused }: Session): PadAction | undefined {
  const go = pad.pressed.has("cross") || pad.pressed.has("options");
  if (!started) return go ? "begin" : undefined;
  if (done) return go ? "again" : undefined;
  if (pad.pressed.has("options")) return paused ? "resume" : "pause";
  return paused && go ? "resume" : undefined;
}

/** Whether the player touched the pad this frame (to show its controls in the hint). */
export const padUsed = (pad: DualSenseState) => pad.pressed.size > 0 || Math.hypot(pad.left.x, pad.left.y) > 0.3 || Math.hypot(pad.right.x, pad.right.y) > 0.3;
