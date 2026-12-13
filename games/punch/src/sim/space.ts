import type { Vec2, Vec3 } from "./rules";

/**
 * Personal space (dec-jkc7g1h): monkeys still pass through each other in physics, so none can shove another
 * (or Punch) off a ledge, but each keeps its body clear of the others by steering. A body on all fours is
 * about this many sphere radii from nose to rump, and this wide.
 */
export const BODY_LENGTH = 2.7;
export const BODY_WIDTH = 1.2;
/** Moving faster than this, a monkey's footprint points the way it goes (the view turns it that way too). */
const MOVING = 0.4;
/** Only monkeys on about the same level crowd each other: not one on a ledge above another. */
const SAME_LEVEL = 0.6;
/** How hard an overlap steers apart (m/s per metre of overlap), up to a limit, and the overlap ignored. */
const GAIN = 8;
const MAX_PUSH = 3;
const SLACK = 0.02;
/** A monkey held still (being groomed) still gives way when it's overlapped this deep (say Punch landed on it). */
const DEEP = 0.3;

export interface Body {
  feet(): Vec3;
  readonly velocity: Readonly<Vec3>;
  readonly radius: number;
}

/** A footprint: a segment and its half-width (a capsule), or a point and a radius (a circle) when still. */
interface Footprint {
  a: Vec2;
  b: Vec2;
  r: number;
  y: number;
}

function footprint(body: Body): Footprint {
  const { x, y, z } = body.feet();
  const v = body.velocity;
  const speed = Math.hypot(v.x, v.z);
  const half = (BODY_LENGTH * body.radius) / 2;
  // Standing still the view turns it to look about, so it keeps clear all round.
  if (speed <= MOVING) return { a: { x, z }, b: { x, z }, r: half, y };
  const r = (BODY_WIDTH * body.radius) / 2;
  const dx = (v.x / speed) * (half - r);
  const dz = (v.z / speed) * (half - r);
  return { a: { x: x - dx, z: z - dz }, b: { x: x + dx, z: z + dz }, r, y };
}

/** The closest points of two segments in the plane. */
export function closestPoints(p1: Vec2, q1: Vec2, p2: Vec2, q2: Vec2): [Vec2, Vec2] {
  const d1 = { x: q1.x - p1.x, z: q1.z - p1.z };
  const d2 = { x: q2.x - p2.x, z: q2.z - p2.z };
  const r = { x: p1.x - p2.x, z: p1.z - p2.z };
  const a = d1.x * d1.x + d1.z * d1.z;
  const e = d2.x * d2.x + d2.z * d2.z;
  const f = d2.x * r.x + d2.z * r.z;
  const clamp = (t: number) => Math.min(1, Math.max(0, t));
  let s = 0;
  let t = 0;
  if (a <= 1e-12 && e <= 1e-12) return [p1, p2];
  if (a <= 1e-12) t = clamp(f / e);
  else {
    const c = d1.x * r.x + d1.z * r.z;
    if (e <= 1e-12) s = clamp(-c / a);
    else {
      const b = d1.x * d2.x + d1.z * d2.z;
      const denom = a * e - b * b;
      s = denom > 1e-12 ? clamp((b * f - c * e) / denom) : 0;
      t = (b * s + f) / e;
      if (t < 0) [t, s] = [0, clamp(-c / a)];
      else if (t > 1) [t, s] = [1, clamp((b - c) / a)];
    }
  }
  return [
    { x: p1.x + d1.x * s, z: p1.z + d1.z * s },
    { x: p2.x + d2.x * t, z: p2.z + d2.z * t },
  ];
}

/**
 * For each body, a velocity that steers it out of the others' way, and the ways it can't walk (`walls`, for
 * `slide`: into a body it's against). The first body (Punch) is never pushed: the troop makes room for him, and
 * he only slides. One held still (being groomed) doesn't give way unless it's overlapped deeply. Two others each
 * give way by half. Deterministic: same order, same result.
 */
export function personalSpace(bodies: readonly Body[], held?: number): { push: Vec2[]; walls: Vec2[][] } {
  const prints = bodies.map(footprint);
  const push = bodies.map(() => ({ x: 0, z: 0 }));
  const walls: Vec2[][] = bodies.map(() => []);
  for (let i = 0; i < prints.length; i++) {
    for (let j = i + 1; j < prints.length; j++) {
      const p = prints[i]!;
      const q = prints[j]!;
      if (Math.abs(p.y - q.y) > SAME_LEVEL) continue;
      const [cp, cq] = closestPoints(p.a, p.b, q.a, q.b);
      let nx = cq.x - cp.x;
      let nz = cq.z - cp.z;
      let d = Math.hypot(nx, nz);
      const overlap = p.r + q.r - d;
      if (overlap <= SLACK) continue;
      if (d < 1e-6) {
        // Touching in a line: apart along their centres; exactly on top of each other: a fixed way apart.
        nx = (q.a.x + q.b.x - p.a.x - p.b.x) / 2;
        nz = (q.a.z + q.b.z - p.a.z - p.b.z) / 2;
        d = Math.hypot(nx, nz);
        if (d < 1e-6) [nx, nz, d] = [Math.cos(j * 2.4), Math.sin(j * 2.4), 1];
      }
      walls[i]!.push({ x: nx / d, z: nz / d });
      walls[j]!.push({ x: -nx / d, z: -nz / d });
      const m = Math.min(MAX_PUSH, (overlap - SLACK) * GAIN);
      const yieldsI = i !== 0 && (i !== held || overlap > DEEP);
      const yieldsJ = j !== held || overlap > DEEP;
      const share = yieldsI && yieldsJ ? 0.5 : 1;
      if (yieldsJ) {
        push[j]!.x += (nx / d) * m * share;
        push[j]!.z += (nz / d) * m * share;
      }
      if (yieldsI) {
        push[i]!.x -= (nx / d) * m * share;
        push[i]!.z -= (nz / d) * m * share;
      }
    }
  }
  const capped = push.map(({ x, z }) => {
    const s = Math.hypot(x, z);
    return s > MAX_PUSH ? { x: (x / s) * MAX_PUSH, z: (z / s) * MAX_PUSH } : { x, z };
  });
  return { push: capped, walls };
}

/** A walk with the part heading into each wall taken out: it slides along a body instead of into it. */
export function slide(v: Vec2, walls: readonly Vec2[]): Vec2 {
  let { x, z } = v;
  for (const n of walls) {
    const into = x * n.x + z * n.z;
    if (into > 0) {
      x -= n.x * into;
      z -= n.z * into;
    }
  }
  return { x, z };
}
