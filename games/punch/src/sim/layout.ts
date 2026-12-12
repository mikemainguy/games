import { createRng } from "@g/core";
import type { Vec2, Vec3 } from "./rules";

/** A cylinder of rock standing on the ground: its centre, radius and the height of its flat top. */
export interface Rock {
  x: number;
  z: number;
  radius: number;
  top: number;
}

/** Where everything goes, as plain numbers: the terrain builds bodies from it, and rules read heights from it. */
export interface Layout {
  /** The mountain's tiers, widest and lowest first. */
  mountain: readonly Rock[];
  /** The rocks around the mountain, one troop monkey on each. */
  perches: readonly Rock[];
  /** Where each troop monkey lives (feet height in y): the summit first, then each perch. */
  homes: readonly Vec3[];
  /** Punch starts here on the ground, between two perches near the wall. */
  start: Vec2;
}

/** The enclosure floor's radius; the wall stands just outside it. */
export const ARENA_RADIUS = 13;
export const PERCH_COUNT = 5;
/** Three tiers, each one jump above the last. */
export const MOUNTAIN: readonly Rock[] = [
  { x: 0, z: 0, radius: 3.4, top: 1 },
  { x: 0, z: 0, radius: 2.2, top: 2 },
  { x: 0, z: 0, radius: 1.2, top: 3 },
];

/** The seed places the perches (angle, distance, size, height) and so where Punch starts. */
export function createLayout(seed: number): Layout {
  const rng = createRng(seed);
  const turn = rng.range(0, Math.PI * 2);
  const step = (Math.PI * 2) / PERCH_COUNT;
  const angles: number[] = [];
  const perches: Rock[] = [];
  for (let i = 0; i < PERCH_COUNT; i++) {
    const angle = turn + i * step + rng.range(-0.25, 0.25);
    const distance = rng.range(7.2, 9.2);
    angles.push(angle);
    perches.push({
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance,
      radius: rng.range(1.8, 2.2),
      top: rng.range(0.6, 1.1),
    });
  }
  const summit = MOUNTAIN[MOUNTAIN.length - 1]!;
  const homes = [summit, ...perches].map(({ x, z, top }) => ({ x, y: top, z }));
  const between = (angles[0]! + angles[1]!) / 2;
  const start = { x: Math.cos(between) * 11.2, z: Math.sin(between) * 11.2 };
  return { mountain: MOUNTAIN, perches, homes, start };
}

/** Every rock, mountain tiers included. */
export const rocksOf = (layout: Layout): readonly Rock[] => [...layout.mountain, ...layout.perches];

/**
 * The height of the ground at (x, z): the top of the highest rock there, or 0.
 * `pad` widens every rock, for a round body whose centre is just past an edge it stands on.
 */
export function groundAt(layout: Layout, x: number, z: number, pad = 0): number {
  let top = 0;
  for (const rock of rocksOf(layout)) {
    if (rock.top > top && Math.hypot(x - rock.x, z - rock.z) <= rock.radius + pad) top = rock.top;
  }
  return top;
}
