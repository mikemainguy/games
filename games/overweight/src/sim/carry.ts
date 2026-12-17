/** Pure rules for picking things up: plain numbers in, a choice out. */

export interface Liftable {
  x: number;
  y: number;
  z: number;
  mass: number;
}

/** An elf reaches this far (m, centre to centre, flat) to pick something up. */
export const REACH = 1.1;
/** And no higher or lower than this above or below its centre. */
export const REACH_UP = 1.2;
/** The heaviest thing an elf can lift over its head (kg): heavier things are pushed. */
export const LIFT_LIMIT = 20;

/** The index of the nearest thing the elf at `at` can lift, or -1. Ties go to the earlier one. */
export function nearestLiftable(at: { x: number; y: number; z: number }, things: readonly Liftable[]): number {
  let best = -1;
  let bestDistance = Infinity;
  things.forEach((t, i) => {
    if (t.mass > LIFT_LIMIT) return;
    const d = Math.hypot(t.x - at.x, t.z - at.z);
    if (d > REACH || Math.abs(t.y - at.y) > REACH_UP || d >= bestDistance) return;
    [best, bestDistance] = [i, d];
  });
  return best;
}

/** The way an elf faces: the way it last walked, or `previous` when it stands still. Radians about y; 0 is +z. */
export function facing(x: number, z: number, previous: number): number {
  return Math.hypot(x, z) > 0.2 ? Math.atan2(x, z) : previous;
}
