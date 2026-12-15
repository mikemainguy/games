import type { Vec3 } from "./layout";
import { KINDS, LANES, type Lane, type Vehicle, xOf } from "./traffic";
import { SETTINGS } from "../settings";

/** A bump knocks her along the way the vehicle drives, out to the side, and up (m/s): a puff of feathers, never a hurt. */
export const KNOCK_ALONG = SETTINGS.bump.knock.along;
export const KNOCK_ASIDE = SETTINGS.bump.knock.aside;
export const KNOCK_UP = SETTINGS.bump.knock.up;
/** Dazed after a bump (no control), then a moment when nothing can bump her again. */
export const DAZE_TICKS = SETTINGS.bump.dazeTicks;
export const SAFE_TICKS = SETTINGS.bump.safeTicks;
/** Slower than this, a vehicle only nudges: no bump. */
export const BUMP_SPEED = SETTINGS.bump.minSpeed;

/** Does something `radius` round, its feet at `feet`, touch the vehicle's box? Clearing its roof doesn't. */
export function touches(v: Vehicle, feet: Vec3, radius: number, lanes: Lane[] = LANES): boolean {
  const k = KINDS[v.kind];
  const lane = lanes[v.lane]!;
  if (feet.y >= k.height) return false;
  const dx = Math.max(0, Math.abs(feet.x - xOf(v, lanes)) - k.length / 2);
  const dz = Math.max(0, Math.abs(feet.z - lane.z) - k.width / 2);
  return Math.hypot(dx, dz) < radius;
}

/** Her velocity after a bump: along the vehicle's way and out of its lane, to whichever side she's on. */
export function knockback(v: Vehicle, feet: Vec3, lanes: Lane[] = LANES): Vec3 {
  const lane = lanes[v.lane]!;
  const side = feet.z >= lane.z ? 1 : -1;
  return { x: lane.dir * KNOCK_ALONG, y: KNOCK_UP, z: side * KNOCK_ASIDE };
}

/** The vehicle that bumps her this tick, if one does: moving, and touching her. */
export const bumpedBy = (vehicles: readonly Vehicle[], feet: Vec3, radius: number, lanes: Lane[] = LANES) =>
  vehicles.find((v) => v.v > BUMP_SPEED && touches(v, feet, radius, lanes));
