import type { Vec3 } from "./tilt";

/** Upward acceleration (m/s², gravity removed) that counts as lifting the phone to jump. Tune in play testing. */
export const LIFT_THRESHOLD = 4;
/** After a lift, ignore motion this long: the stop at the top of a lift would read as another. */
export const LIFT_REFRACTORY_MS = 350;

export interface LiftDetector {
  /** One devicemotion reading: `acceleration` without gravity, `down` from the current orientation. True on a lift. */
  update(acceleration: Vec3, down: Vec3, timeMs: number): boolean;
}

/** Detects a sharp lift: acceleration along earth-up (opposite `down`) above the threshold (que-db2c6d0). */
export function createLiftDetector(threshold = LIFT_THRESHOLD, refractoryMs = LIFT_REFRACTORY_MS): LiftDetector {
  let quietUntil = -Infinity;
  return {
    update(a, down, timeMs) {
      if (timeMs < quietUntil) return false;
      const up = -(a.x * down.x + a.y * down.y + a.z * down.z);
      if (up < threshold) return false;
      quietUntil = timeMs + refractoryMs;
      return true;
    },
  };
}
