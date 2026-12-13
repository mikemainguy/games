import { createRng } from "@g/core";
import { createMonkeyMountain } from "./monkeyMountain";
import type { Vec2, Vec3 } from "./rules";
import { type Slab, slabTop } from "./slab";

/** A cylinder of rock standing on the ground: its centre, radius and the height of its flat top. */
export interface Rock {
  x: number;
  z: number;
  radius: number;
  top: number;
}

/** The quiet places Punch can find, each with a line of his story (the view's story.ts holds the words). */
export const MEMORY_IDS = ["lookout", "rest", "climb", "edge", "watched"] as const;
export type MemoryId = (typeof MEMORY_IDS)[number];

export interface Memory extends Vec3 {
  id: MemoryId;
}

/** Where everything goes, as plain numbers: the terrain builds bodies from it, and rules read heights from it. */
export interface Layout {
  /** The mountain's tiers, widest and lowest first. */
  mountain: readonly Rock[];
  /** The rocks around the mountain, one troop monkey on each. */
  perches: readonly Rock[];
  /** Irregular pieces with flat or sloping tops: Monkey Mountain's massif, its ramps and props (enclosure 2). None in v1. */
  slabs: readonly Slab[];
  /** Where each troop monkey lives (feet height in y): the summit first, then each perch. */
  homes: readonly Vec3[];
  /** Punch starts here on the ground, between two perches near the wall. */
  start: Vec2;
  /** The memory spots, in MEMORY_IDS order (feet height in y). */
  memories: readonly Memory[];
  /** How far the seed turned the whole place, in radians from +x towards +z: the view turns its models to match. 0 in v1. */
  turn: number;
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

/** Which enclosure: 1, the round v1 mountain of stacked tiers; 2, the real Monkey Mountain (the game's enclosure, dec-8jj0qe6). */
export type Enclosure = 1 | 2;

/** The seed places the perches (angle, distance, size, height) and so where Punch starts; in Monkey Mountain it turns the place. */
export function createLayout(seed: number, enclosure: Enclosure = 1): Layout {
  if (enclosure === 2) return createMonkeyMountain(seed);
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
  /** Halfway between perch i and the next, which is clear ground. */
  const between = (i: number) => (angles[i]! + angles[i + 1]!) / 2;
  const at = (angle: number, distance: number) => ({ x: Math.cos(angle) * distance, z: Math.sin(angle) * distance });
  const start = at(between(0), 11.2);
  const gather = perches[2]!;
  const inward = Math.hypot(gather.x, gather.z);
  const ground = (id: MemoryId, p: Vec2): Memory => ({ id, ...p, y: 0 });
  const memories: Memory[] = [
    { id: "lookout", x: summit.x, y: summit.top, z: summit.z }, // the top of the mountain
    ground("rest", at(between(2), 11.4)), // a quiet corner by the fence
    ground("climb", at(between(1), MOUNTAIN[0]!.radius + 1)), // the foot of the mountain
    ground("edge", at(Math.atan2(gather.z, gather.x), inward - gather.radius - 1)), // the edge of where the troop gathers
    ground("watched", at(between(3), 6)), // open ground
  ];
  return { mountain: MOUNTAIN, perches, slabs: [], homes, start, memories, turn: 0 };
}

/** Every rock, mountain tiers included. */
export const rocksOf = (layout: Layout): readonly Rock[] => [...layout.mountain, ...layout.perches];

/**
 * The height of the ground at (x, z): the top of the highest rock or slab there, or 0.
 * `pad` widens every rock, for a round body whose centre is just past an edge it stands on.
 */
export function groundAt(layout: Layout, x: number, z: number, pad = 0): number {
  let top = 0;
  for (const rock of rocksOf(layout)) {
    if (rock.top > top && Math.hypot(x - rock.x, z - rock.z) <= rock.radius + pad) top = rock.top;
  }
  for (const slab of layout.slabs) top = Math.max(top, slabTop(slab, x, z, pad) ?? 0);
  return top;
}
