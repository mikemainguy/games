/** Pure rules for things whose mass changes: melting ice and growing snowballs. Plain numbers, no Babylon. */

/** Ice melts this much (kg) per second on its own, and `HEAT` times as fast near a heater. */
export const MELT_PER_SECOND = 0.15;
export const HEAT = 4;
/** A heater warms ice whose centre is within this distance (m). */
export const HEATER_REACH = 1.4;
/** Ice lighter than this is a puddle: gone. */
export const PUDDLE = 0.5;
/** A snowball rolled on snow gains this much (kg) per metre. */
export const SNOW_PER_METRE = 2;

/** Ice's mass after one tick of `dt` seconds, warmed or not. Never below zero. */
export function melt(mass: number, dt: number, warmed: boolean): number {
  return Math.max(0, mass - MELT_PER_SECOND * (warmed ? HEAT : 1) * dt);
}

/** A snowball's mass after rolling `metres` on snow. */
export function gather(mass: number, metres: number): number {
  return mass + SNOW_PER_METRE * Math.max(0, metres);
}

/** The size of something of the same stuff at `mass`, given its size `size0` at `mass0`: it scales as the cube root. */
export function sizeFor(mass: number, mass0: number, size0: number): number {
  return size0 * Math.cbrt(Math.max(0, mass) / mass0);
}

/** Whether a collider of size `built` should be rebuilt for `size`: once it's off by more than 3%. */
export function needsRebuild(built: number, size: number): boolean {
  return Math.abs(size - built) > built * 0.03;
}

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
