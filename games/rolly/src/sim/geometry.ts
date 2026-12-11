/**
 * The visible terrain mesh (dec-qna9g6a, dec-mte4ea2): the structured layout of patches.ts, with
 * exact heights from the rounded shape (outline.ts). Pure numbers: terrain.ts hands them to Babylon.
 */
import { CELL } from "./level";
import { BASE_Y, type HeightGrid } from "./heights";
import { type Point, type Quad, quadrantQuads } from "./patches";

export interface Geometry {
  positions: number[];
  indices: number[];
  /** Per vertex: the tier whose colour it takes. */
  tiers: number[];
  /**
   * A unit normal per vertex, three numbers each: on surfaces from the exact shape (so triangle
   * shapes can't skew the shading); on walls level and facing out, averaged with the wall pieces beside it.
   */
  normals: number[];
  /** The vertices that belong to walls. */
  walls: Set<number>;
}

const key = (p: Point) => `${p.x.toFixed(6)},${p.z.toFixed(6)}`;

/**
 * Every outline runs along lines of the layout, so each quad lies on one tier: it gets that
 * tier's surface, and each side it shares with a quad on another tier gets a wall, from the tier
 * above down to the one below (stacked a tier at a time), or to BASE_Y over a pit. Surfaces share
 * vertices with surfaces and walls with walls, so each shades smoothly.
 */
export function terrainGeometry(grid: HeightGrid): Geometry {
  const { outline } = grid;
  const positions: number[] = [];
  const indices: number[] = [];
  const tiers: number[] = [];
  const normals: number[] = [];
  const wallNormals = new Map<number, [number, number, number]>();
  const ids = new Map<string, number>();

  const vertex = (id: string, p: Point, tier: number, y: () => number, normal: () => [number, number, number]) => {
    let v = ids.get(id);
    if (v === undefined) {
      v = positions.length / 3;
      ids.set(id, v);
      positions.push(p.x, y(), p.z);
      tiers.push(tier);
      normals.push(...normal());
    }
    return v;
  };
  const level0 = (): [number, number, number] => [0, 0, 0]; // walls: filled in at the end
  const onSurface = (p: Point, m: number) =>
    vertex(`${key(p)}#${m}`, p, m, () => outline.height(m, p.x, p.z), () => outline.normal(m, p.x, p.z));
  // Walls get their own vertices: shared with the lip, they took its uneven normals and showed streaks.
  const wallTop = (p: Point, k: number) => vertex(`${key(p)}^${k}`, p, k, () => outline.height(k, p.x, p.z), level0);
  const underWall = (p: Point, k: number) =>
    vertex(`${key(p)}_${k}`, p, k, () => (k === 0 ? BASE_Y : outline.height(k - 1, p.x, p.z)), level0);

  // Babylon's computed normal points along -(e1 × e2) for a triangle's edges e1, e2 (tested: tops face up).
  const surface = (poly: Point[], m: number) => {
    let area = 0;
    poly.forEach((a, n) => {
      const b = poly[(n + 1) % poly.length]!;
      area += a.z * b.x - a.x * b.z;
    });
    const vs = (area > 0 ? [...poly].reverse() : poly).map((p) => onSurface(p, m));
    for (let n = 1; n < vs.length - 1; n++) indices.push(vs[0]!, vs[n]!, vs[n + 1]!);
  };
  /** A wall along p–q, facing `outside` (a point on the lower side). */
  const wall = (p: Point, q: Point, k: number, outside: Point) => {
    const right = (q.z - p.z) * (outside.x - p.x) - (q.x - p.x) * (outside.z - p.z) > 0;
    const [a, b] = right ? [p, q] : [q, p];
    // a → b with the outside on the right, seen from above: (top a, top b, bottom b) faces out.
    const [at, bt, bb, ab] = [wallTop(a, k), wallTop(b, k), underWall(b, k), underWall(a, k)];
    indices.push(at, bb, bt, at, ab, bb);
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    for (const v of [at, bt, bb, ab]) {
      const n = wallNormals.get(v) ?? [0, 0, 0];
      wallNormals.set(v, [n[0] + (b.z - a.z) / length, 0, n[2] - (b.x - a.x) / length]);
    }
  };

  // Every quadrant of every block, and of the pit blocks around the island (for the walls at its edge).
  const level = { cols: (grid.sizeX - 2 * CELL) / CELL, rows: (grid.sizeZ - 2 * CELL) / CELL };
  const half = CELL / 2;
  const sides = new Map<string, { tier: number; a: Point; b: Point; sample: Point }[]>();
  for (let b = 0; b <= level.rows; b++) {
    for (let a = 0; a <= level.cols; a++) {
      const vx = a * CELL - (level.cols * CELL) / 2;
      const vz = b * CELL - (level.rows * CELL) / 2;
      const around = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => outline.blockTier(vx + sx! * half, vz + sz! * half));
      const flat = around.every((t) => t === around[0]);
      if (flat && around[0]! < 0) continue;
      for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
        for (const quad of quadrantQuads(vx, vz, sx, sz, outline.corner, flat)) place(quad);
      }
    }
  }
  function place({ corners, sample }: Quad) {
    const tier = outline.tierAt(sample.x, sample.z);
    if (tier >= 0) surface(corners, tier);
    corners.forEach((p, n) => {
      const q = corners[(n + 1) % corners.length]!;
      const id = [key(p), key(q)].sort().join("|");
      sides.set(id, [...(sides.get(id) ?? []), { tier, a: p, b: q, sample }]);
    });
  }
  for (const [first, second] of sides.values()) {
    if (!second || first!.tier === second.tier) continue;
    const [lo, hi] = first!.tier < second.tier ? [first!, second] : [second, first!];
    for (let k = lo.tier + 1; k <= hi.tier; k++) wall(hi.a, hi.b, k, lo.sample);
  }
  for (const [v, [x, , z]] of wallNormals) normals.splice(v * 3, 3, x / Math.hypot(x, z), 0, z / Math.hypot(x, z));
  return { positions, indices, tiers, normals, walls: new Set(wallNormals.keys()) };
}
