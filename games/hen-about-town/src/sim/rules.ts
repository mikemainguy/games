/** Small pure rules shared by the sim's modules. */
import type { Vec2 } from "./layout";

export const TICKS_PER_SECOND = 60;

/** The change that takes velocity `current` towards `target`, at most `maxChange` long. */
export function steer(current: Vec2, target: Vec2, maxChange: number): Vec2 {
  const dx = target.x - current.x;
  const dz = target.z - current.z;
  const length = Math.hypot(dx, dz);
  if (length <= maxChange) return { x: dx, z: dz };
  return { x: (dx / length) * maxChange, z: (dz / length) * maxChange };
}

/** Standing on something: feet within a few centimetres of the ground beneath, and not flying up or down. */
export function isGrounded(feetY: number, groundY: number, verticalSpeed: number): boolean {
  return feetY - groundY < 0.08 && Math.abs(verticalSpeed) < 1.2;
}

/** The way something moving at (x, z) faces, as a yaw (0 faces +z, clockwise from above). */
export const yawOf = (v: Vec2) => Math.atan2(v.x, v.z);
