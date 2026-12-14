/** Riding on vehicles (SPEC.md, Flight: Riding; dec-9cqmatm): landing on one is safe, standing on one carries her. Pure rules. */
import { BOUNDS, type Vec3 } from "./layout";

/** A contact this far below her centre (a fraction of her radius) is under her feet: she's on it, not hit by it. */
export const UNDERFOOT = 0.5;
/** Riding towards the edge of town, she hops off this far (m) before it. */
export const HOP_EDGE = 6;
/** Her hop off: this fast up (m/s), and at most this fast across (m/s). */
export const HOP_UP = 4.5;
export const HOP_ACROSS = 5;
const G = 9.81;

/** Is a contact at height `y` under her feet, her centre at `centre`? */
export const underfoot = (y: number, centre: number, radius: number) => y <= centre - radius * UNDERFOOT;

/**
 * Sorts what she touched: the first vehicle under her feet (she's on it), and the first she was hit by from the
 * side, never the one she's on or the one that last carried her (walking into its cab while riding is no bump).
 */
export function sortContacts<B, V>(contacts: readonly { body: B; point: Vec3 }[], vehicleOf: (body: B) => V | undefined, centre: number, radius: number, carriedBy?: V) {
  let [under, hit] = [undefined as V | undefined, undefined as V | undefined];
  for (const c of contacts) {
    const v = vehicleOf(c.body);
    if (v === undefined) continue;
    if (underfoot(c.point.y, centre, radius)) under ??= v;
    else if (v !== carriedBy) hit ??= v;
  }
  return { under, hit: hit === under ? undefined : hit };
}

/** Is she, at x, carried by a vehicle going `dir` (along x), about to reach the edge of town? */
export const nearEdge = (x: number, dir: number, edge = HOP_EDGE) => (dir > 0 ? x > BOUNDS.x1 - edge : x < BOUNDS.x0 + edge);

/** Her velocity for a hop from `from` to land on `to`: up, and across as far as it reaches (it lands lower, so later). */
export function hopOff(from: Vec3, to: Vec3): Vec3 {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  const flight = (HOP_UP + Math.sqrt(HOP_UP * HOP_UP + 2 * G * Math.max(0, from.y - to.y))) / G;
  const across = d === 0 ? 0 : Math.min(HOP_ACROSS, d / flight) / d;
  return { x: dx * across, y: HOP_UP, z: dz * across };
}
