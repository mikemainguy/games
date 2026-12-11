/**
 * The level's exact rounded shape (dec-qna9g6a), as functions of a point. Pure numbers, no Babylon.
 *
 * "Tier t or higher" is a union of square blocks. Seen from above its outline is rounded with
 * radius `corner`: outer corners cut to an arc, inner corners filled with one (two blocks that
 * touch only diagonally stay apart). Over that, the horizontal edges get radius ROUND: a lip where
 * the top drops, a fillet at the base of a wall.
 */
import { CELL, type Level, cellAt } from "./level";

/** Radius of the horizontal edges: lips over drops and fillets at wall bases. */
export const ROUND = 0.3;
/** Default radius of the vertical edges (corners seen from above): 45% of a block, chosen in play tests. Try others with ?corner=0.6. */
export const CORNER = 0.9;
/** The corner radius is kept in this range: at least ROUND, so a corner holds its edges' profiles (dec-mte4ea2), and under half a block. */
export const MIN_CORNER = ROUND;
export const MAX_CORNER = CELL / 2 - 0.05;
/** The floor of holes and of the space around the island: far below FALL_Y, so a fall is caught first. */
export const PIT = -12;

const HALF = CELL / 2;
const EPS = 1e-6;
/** How far a quarter circle of radius r has dropped `e` from where it starts curving. */
const curve = (r: number, e: number) => (e >= r ? 0 : r - Math.sqrt(r * r - (r - e) * (r - e)));

type Piece = { seg: true; ax: number; az: number; bx: number; bz: number } | { seg: false; cx: number; cz: number; sx: number; sz: number };

export interface Outline {
  readonly top: number;
  /** The corner radius in use, clamped to [MIN_CORNER, MAX_CORNER]. */
  readonly corner: number;
  /** The tier of the block under a point, unrounded, or -1 off the island. */
  blockTier(x: number, z: number): number;
  /** Is (x, z) inside "tier t or higher", rounded? */
  inside(t: number, x: number, z: number): boolean;
  /** The rounded tier at a point (on a boundary, the higher side), or -1 over a pit. */
  tierAt(x: number, z: number): number;
  /** The same, for a point known not to lie on a boundary: a quarter of the work. */
  tierInside(x: number, z: number): number;
  /** Distance from (x, z) to the outline of "tier t or higher"; anything past ROUND + 1 may read as Infinity. */
  distance(t: number, x: number, z: number): number;
  /** The height of tier m's surface at a point: lips at its own outline, fillets at the outline above. */
  height(m: number, x: number, z: number): number;
  /** The unit normal of tier m's surface at a point, from the exact shape: level on flat ground, sideways at an edge. */
  normal(m: number, x: number, z: number): [number, number, number];
  /** The height of the ground at a point, or PIT. */
  surfaceAt(x: number, z: number): number;
}

export function createOutline(level: Level, wanted = CORNER): Outline {
  const corner = Math.min(MAX_CORNER, Math.max(MIN_CORNER, wanted));
  const top = Math.max(...level.cells.map((c) => c.height));
  const ox = (level.cols * CELL) / 2;
  const oz = (level.rows * CELL) / 2;
  const blockTier = (x: number, z: number) => cellAt(level, x, z)?.height ?? -1;
  const inTier = (t: number, x: number, z: number) => blockTier(x, z) >= t;

  function inside(t: number, x: number, z: number): boolean {
    const here = inTier(t, x, z);
    const vx = Math.round((x + ox) / CELL) * CELL - ox;
    const vz = Math.round((z + oz) / CELL) * CELL - oz;
    const dx = x - vx;
    const dz = z - vz;
    if (Math.abs(dx) >= corner || Math.abs(dz) >= corner) return here;
    const acrossX = inTier(t, vx - dx, z);
    const acrossZ = inTier(t, x, vz - dz);
    const fromCentre = Math.hypot(corner - Math.abs(dx), corner - Math.abs(dz));
    if (here) return acrossX || acrossZ || fromCentre <= corner;
    return acrossX && acrossZ && inTier(t, vx - dx, vz - dz) && fromCentre > corner;
  }

  function tierAt(x: number, z: number): number {
    for (let t = top; t >= 0; t--) {
      for (const [ex, ez] of [[-EPS, -EPS], [EPS, -EPS], [-EPS, EPS], [EPS, EPS]] as const) if (inside(t, x + ex, z + ez)) return t;
    }
    return -1;
  }

  // The outline's pieces around each grid corner: straight half-edges, and an arc where it turns.
  const pieces: Piece[][][] = [];
  for (let t = 0; t <= top; t++) {
    const perVertex: Piece[][] = [];
    for (let b = 0; b <= level.rows; b++) {
      for (let a = 0; a <= level.cols; a++) {
        const vx = a * CELL - ox;
        const vz = b * CELL - oz;
        const cell = (sx: number, sz: number) => inTier(t, vx + sx * HALF, vz + sz * HALF);
        const quads = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;
        const ins = quads.map(([sx, sz]) => cell(sx, sz));
        const count = ins.filter(Boolean).length;
        const diagonal = count === 2 && ins[0] === ins[3];
        const turns = count === 1 || count === 3 || diagonal;
        const trim = turns ? corner : 0;
        const list: Piece[] = [];
        for (const s of [1, -1]) {
          if (cell(s, 1) !== cell(s, -1)) list.push({ seg: true, ax: vx + s * trim, az: vz, bx: vx + s * HALF, bz: vz });
          if (cell(1, s) !== cell(-1, s)) list.push({ seg: true, ax: vx, az: vz + s * trim, bx: vx, bz: vz + s * HALF });
        }
        if (turns) {
          quads.forEach(([sx, sz], q) => {
            if ((count === 3) !== ins[q]) list.push({ seg: false, cx: vx + sx * corner, cz: vz + sz * corner, sx, sz });
          });
        }
        perVertex.push(list);
      }
    }
    pieces.push(perVertex);
  }

  /**
   * The nearest point of tier t's outline: its distance, and the unit direction across the outline
   * there (from it towards (x, z); for a point on the outline, either way across).
   */
  function nearest(t: number, x: number, z: number): [number, number, number] {
    let best: [number, number, number] = [Infinity, 0, 0];
    const consider = (qx: number, qz: number, across: [number, number]) => {
      const d = Math.hypot(x - qx, z - qz);
      if (d < best[0]) best = d > 1e-9 ? [d, (x - qx) / d, (z - qz) / d] : [d, ...across];
    };
    const reach = HALF + ROUND;
    const a0 = Math.max(0, Math.ceil((x - reach + ox) / CELL));
    const a1 = Math.min(level.cols, Math.floor((x + reach + ox) / CELL));
    const b0 = Math.max(0, Math.ceil((z - reach + oz) / CELL));
    const b1 = Math.min(level.rows, Math.floor((z + reach + oz) / CELL));
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        for (const p of pieces[t]![b * (level.cols + 1) + a]!) {
          if (p.seg) {
            const lx = p.bx - p.ax;
            const lz = p.bz - p.az;
            const length = Math.hypot(lx, lz) || 1;
            const k = Math.max(0, Math.min(1, ((x - p.ax) * lx + (z - p.az) * lz) / (length * length)));
            consider(p.ax + k * lx, p.az + k * lz, [lz / length, -lx / length]);
          } else if ((x - p.cx) * p.sx <= 0 && (z - p.cz) * p.sz <= 0) {
            // On the arc's side of its centre: the nearest point is along the radius.
            // At the centre itself every point of the arc is a radius away: take its middle.
            const r = Math.hypot(x - p.cx, z - p.cz);
            const [ux, uz] = r > 1e-12 ? [(x - p.cx) / r, (z - p.cz) / r] : [-p.sx * Math.SQRT1_2, -p.sz * Math.SQRT1_2];
            consider(p.cx + ux * corner, p.cz + uz * corner, [ux, uz]);
          }
        }
      }
    }
    return best;
  }
  const distance = (t: number, x: number, z: number) => nearest(t, x, z)[0];

  /** Which way the distance from tier t's outline grows at (x, z), on the given side of it (exact: no sampling across block edges). */
  function away(t: number, x: number, z: number, inward: boolean): [number, number] {
    const [d, dx, dz] = nearest(t, x, z);
    if (d > 1e-9) return [dx, dz];
    return inside(t, x + dx * 1e-4, z + dz * 1e-4) === inward ? [dx, dz] : [-dx, -dz]; // on the outline: pick the side
  }
  /** How fast a quarter circle of radius ROUND climbs `e` in from its edge (vertical at the edge itself). */
  const slope = (e: number) => {
    const d = ROUND - Math.max(e, 1e-9);
    return d <= 0 ? 0 : d / Math.sqrt(ROUND * ROUND - d * d);
  };
  function normal(m: number, x: number, z: number): [number, number, number] {
    // height = m - lip(distance in from tier m's edge) + fillet(distance out from tier m+1's edge).
    let gx = 0;
    let gz = 0;
    const lip = slope(distance(m, x, z));
    if (lip > 0) {
      const [dx, dz] = away(m, x, z, true);
      gx += lip * dx;
      gz += lip * dz;
    }
    const fillet = m < top ? slope(distance(m + 1, x, z)) : 0;
    if (fillet > 0) {
      const [dx, dz] = away(m + 1, x, z, false);
      gx -= fillet * dx;
      gz -= fillet * dz;
    }
    const length = Math.hypot(gx, 1, gz);
    return [-gx / length, 1 / length, -gz / length];
  }

  const height = (m: number, x: number, z: number) =>
    m - curve(ROUND, distance(m, x, z)) + (m < top ? curve(ROUND, distance(m + 1, x, z)) : 0);

  return {
    top,
    corner,
    blockTier,
    inside,
    tierAt,
    tierInside(x, z) {
      for (let t = top; t >= 0; t--) if (inside(t, x, z)) return t;
      return -1;
    },
    distance,
    height,
    normal,
    surfaceAt(x, z) {
      const t = tierAt(x, z);
      return t < 0 ? PIT : height(t, x, z);
    },
  };
}
