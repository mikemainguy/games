/**
 * How the terrain mesh is laid out (dec-mte4ea2): structured, lined up with the blocks, so every
 * edge of the rounded shape runs along a line of the mesh. Pure numbers.
 *
 * Each block is split into four quadrants, one per grid corner. A quadrant, in local coordinates
 * u (along one block edge) and w (along the other), both from 0 at the grid corner to 1 at the
 * block's middle (one unit is half a block), is:
 * - the corner square [0, c]²: polar around its far corner (c, c), where any arc of radius c
 *   centres. Rings sit at the arc and at the lip and fillet profile steps either side of it; rays
 *   leave at fixed angles, the same in every corner square, so mirrored neighbours line up;
 * - two edge strips, ROUND wide, along each block edge past the corner square, cut parallel to
 *   the edge at the profile steps;
 * - the flat rest, in two rectangles.
 */
import { ROUND } from "./outline";

export interface Point {
  x: number;
  z: number;
}

/** A piece of the mesh: a convex polygon (three or four corners), and a point inside it for finding its tier. */
export interface Quad {
  corners: Point[];
  sample: Point;
}

/** Steps through the lip and fillet profile: distances from an edge at equal angles round a quarter circle of radius ROUND. */
export const PROFILE_STEPS = 5;
export const PROFILE = Array.from({ length: PROFILE_STEPS + 1 }, (_, k) => ROUND * (1 - Math.cos(((k / PROFILE_STEPS) * Math.PI) / 2)));
/** Rays per corner square: 7.5° apart. */
export const RAYS = 12;

/**
 * A number that identifies a point to 1e-5 units: equal for the same point however it was
 * computed, and quick to use as a map key (formatting strings was most of the mesh's build time).
 */
export const pointKey = (p: Point) => Math.round(p.x * 1e5) * 1e7 + Math.round(p.z * 1e5);

/**
 * The quads of one quadrant, in world coordinates. (vx, vz) is the grid corner, (sx, sz) the
 * direction into the block, `corner` the corner radius. A `flat` quadrant (one tier throughout)
 * is a single quad.
 */
export function quadrantQuads(vx: number, vz: number, sx: number, sz: number, corner: number, flat: boolean): Quad[] {
  const at = (u: number, w: number): Point => ({ x: vx + sx * u, z: vz + sz * w });
  const quads: Quad[] = [];
  // A piece's tier is read at the average of its corners: inside it, as pieces are convex.
  const add = (corners: Point[]) => {
    const distinct = corners.filter((p, n) => pointKey(p) !== pointKey(corners[(n + 1) % corners.length]!));
    if (distinct.length < 3) return;
    const sample = { x: distinct.reduce((s, p) => s + p.x, 0) / distinct.length, z: distinct.reduce((s, p) => s + p.z, 0) / distinct.length };
    quads.push({ corners: distinct, sample });
  };
  const rect = (u0: number, w0: number, u1: number, w1: number) => add([at(u0, w0), at(u1, w0), at(u1, w1), at(u0, w1)]);

  if (flat) {
    rect(0, 0, 1, 1);
    return quads;
  }
  const c = corner;
  // The corner square: ray j leaves (c, c) at φ = j·90°/RAYS from straight down -w, ending on w = 0 or u = 0.
  const rings = [...new Set([0, ...PROFILE.map((o) => c - o), ...PROFILE.map((o) => c + o)])].filter((r) => r >= 0).sort((a, b) => a - b);
  const rays = Array.from({ length: RAYS + 1 }, (_, j) => {
    const phi = ((j / RAYS) * Math.PI) / 2;
    // Exact ends (no trig drift), so the neighbouring corner square, mirrored, finds the same points.
    const end = j === RAYS / 2 ? [0, 0] : j < RAYS / 2 ? [c - c * Math.tan(phi), 0] : [0, c - c / Math.tan(phi)];
    const reach = Math.hypot(c - end[0]!, c - end[1]!);
    const point = (r: number): [number, number] =>
      r >= reach ? (end as [number, number]) : j === 0 ? [c, c - r] : j === RAYS ? [c - r, c] : [c - r * Math.sin(phi), c - r * Math.cos(phi)];
    return { phi, reach, point };
  });
  for (let j = 0; j < RAYS; j++) {
    const [a, b] = [rays[j]!, rays[j + 1]!];
    for (let i = 0; i < rings.length; i++) {
      const r0 = rings[i]!;
      const r1 = i + 1 < rings.length ? rings[i + 1]! : Infinity; // the last band runs out to the square's edge
      if (r0 >= Math.max(a.reach, b.reach)) break;
      add([a.point(r0), b.point(r0), b.point(r1), a.point(r1)].map(([u, w]) => at(u, w)));
    }
  }
  // Edge strips, then the flat rest.
  for (let k = 0; k < PROFILE_STEPS; k++) {
    rect(c, PROFILE[k]!, 1, PROFILE[k + 1]!);
    rect(PROFILE[k]!, c, PROFILE[k + 1]!, 1);
  }
  rect(c, ROUND, 1, 1);
  rect(ROUND, c, c, 1);
  return quads;
}
