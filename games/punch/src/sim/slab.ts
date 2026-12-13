import type { Vec2, Vec3 } from "./rules";

/** What a slab is, for the view's looks: faux rock, a fallen log, or the concrete shelter. */
export type SlabKind = "rock" | "log" | "shelter";

/**
 * A piece of the enclosure standing on the ground (Monkey Mountain, dec-8jj0qe6): a convex footprint,
 * walls straight up, and a flat or sloping top. The terrain builds it as a convex hull; `slabTop` reads
 * its height exactly, so the rules never ask the physics where the ground is (pri-w7jevfq).
 */
export interface Slab {
  kind: SlabKind;
  /** The footprint's corners, in order round it (either way). It must be convex. */
  points: readonly Vec2[];
  /** The top's height over the footprint's centre. */
  top: number;
  /** How much the top rises per metre east (x) and north (z): zero for a flat top. */
  rise: Vec2;
}

const centreOf = (points: readonly Vec2[]): Vec2 => ({
  x: points.reduce((s, p) => s + p.x, 0) / points.length,
  z: points.reduce((s, p) => s + p.z, 0) / points.length,
});

/** The height of the slab's top plane at (x, z), never below the ground. */
export function planeAt(slab: Slab, x: number, z: number): number {
  const c = centreOf(slab.points);
  return Math.max(0, slab.top + slab.rise.x * (x - c.x) + slab.rise.z * (z - c.z));
}

/** The closest point of segment a–b to p. */
const nearestOn = (p: Vec2, a: Vec2, b: Vec2): Vec2 => {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return { x: a.x + dx * t, z: a.z + dz * t };
};

/**
 * The top of the slab above (x, z), or undefined when it's off the slab. `pad` widens the footprint, for
 * a round body whose centre is just past an edge it stands on: there the top is read at the nearest edge.
 */
export function slabTop(slab: Slab, x: number, z: number, pad = 0): number | undefined {
  const { points } = slab;
  let sign = 0;
  let inside = true;
  let nearest: Vec2 = points[0]!;
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    const cross = (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    if (cross !== 0) {
      if (sign === 0) sign = Math.sign(cross);
      else if (Math.sign(cross) !== sign) inside = false;
    }
    const q = nearestOn({ x, z }, a, b);
    const d = Math.hypot(x - q.x, z - q.z);
    if (d < best) [best, nearest] = [d, q];
  }
  if (inside) return planeAt(slab, x, z);
  return best <= pad ? planeAt(slab, nearest.x, nearest.z) : undefined;
}

/** A flat-topped piece of rock (or shelter) with these corners. */
export const plateau = (points: readonly Vec2[], top: number, kind: SlabKind = "rock"): Slab => ({ kind, points, top, rise: { x: 0, z: 0 } });

/** A straight strip from one point to another, `width` wide, its top sloping evenly between their heights: a ramp, or a log. */
export function ramp(from: Vec3, to: Vec3, width: number, kind: SlabKind = "rock"): Slab {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  const side = { x: -along.z * (width / 2), z: along.x * (width / 2) };
  const grade = (to.y - from.y) / length;
  return {
    kind,
    points: [
      { x: from.x - side.x, z: from.z - side.z },
      { x: to.x - side.x, z: to.z - side.z },
      { x: to.x + side.x, z: to.z + side.z },
      { x: from.x + side.x, z: from.z + side.z },
    ],
    top: (from.y + to.y) / 2,
    rise: { x: along.x * grade, z: along.z * grade },
  };
}

/** The same slab turned `angle` radians about the centre of the enclosure (anticlockwise seen from above, like the layout's angles). */
export function turnSlab(slab: Slab, angle: number): Slab {
  const turn = turner(angle);
  return { ...slab, points: slab.points.map(turn), rise: turn(slab.rise) };
}

/** Turns points (and directions) `angle` radians about the origin, from +x towards +z. */
export const turner =
  (angle: number) =>
  <T extends Vec2>(p: T): T => ({
    ...p,
    x: p.x * Math.cos(angle) - p.z * Math.sin(angle),
    z: p.x * Math.sin(angle) + p.z * Math.cos(angle),
  });

/** The corners of the slab's solid, for its convex hull: each footprint corner at `floor` and on the top. */
export const slabCorners = (slab: Slab, floor: number): Vec3[] =>
  slab.points.flatMap((p) => [
    { x: p.x, y: floor, z: p.z },
    { x: p.x, y: planeAt(slab, p.x, p.z), z: p.z },
  ]);
