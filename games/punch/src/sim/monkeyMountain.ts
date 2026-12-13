import { createRng } from "@g/core";
import type { Layout, Memory, MemoryId, Rock } from "./layout";
import type { Vec2, Vec3 } from "./rules";
import { type Slab, plateau, ramp, turnSlab, turner } from "./slab";

/**
 * The real Monkey Mountain at Ichikawa City Zoo, as the sim sees it (the game's enclosure, dec-8jj0qe6): one
 * irregular massif of faux rock in three tiers, with sloping slabs to walk up and a ledge to hop onto,
 * boulders round it, a fallen log, and the concrete shelter by the wall. The pieces are fixed numbers
 * (metres, before the seed turns the whole enclosure), so the same seed always builds the same place.
 */

const p = (x: number, z: number): Vec2 => ({ x, z });
const at = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** The massif: tiers each one jump (1 m) above the last, walked up by ramps of 16–21°. */
export const MASSIF: readonly Slab[] = [
  plateau([p(-4, -1), p(-1.2, -3.2), p(2.5, -2.9), p(4.4, -0.2), p(3.4, 3.2), p(-0.8, 4.4), p(-3.9, 2.6)], 1),
  plateau([p(-2, 0.4), p(0.6, -1.2), p(2.7, 0.2), p(2.4, 2.5), p(-0.4, 3.2), p(-2.3, 2.1)], 2),
  plateau([p(-0.7, 0.8), p(1.1, 0.4), p(1.8, 1.6), p(0.9, 2.6), p(-0.6, 2.3)], 3), // the summit
  plateau([p(-5.2, -1.2), p(-4, -2.4), p(-3.2, -1.4), p(-4.2, 0.2)], 0.5), // a ledge on the west face
  ramp(at(0.2, 0, -6), at(0.6, 1.02, -2.9), 1.6), // a slab up from the ground to the first tier
  ramp(at(3.4, 1, -1.6), at(2.9, 2.02, 1), 1.2), // and one from the first tier to the second
];

/** The fallen log, and the shelter against the wall (too tall to climb). */
export const PROPS: readonly Slab[] = [
  ramp(at(-7.6, 0.45, -4.4), at(-5.4, 0.45, -6.8), 0.7, "log"),
  plateau([p(-10.3, 5.2), p(-7.6, 8.4), p(-6.4, 7.4), p(-9.1, 4.2)], 2.4, "shelter"),
];

/** Round boulders, one troop monkey on each. */
export const BOULDERS: readonly Rock[] = [
  { x: 7.5, z: -3.5, radius: 1.3, top: 0.8 },
  { x: 7, z: 5, radius: 1.1, top: 1 },
];

/** Where the troop lives (feet height in y), the summit first: tiers, the ledge, then the boulders. */
const HOMES: readonly Vec3[] = [
  at(0.5, 3, 1.55),
  at(-1.3, 2, 2.2),
  at(-3, 1, 1.2),
  at(-4.15, 0.5, -1.2),
  ...BOULDERS.map(({ x, z, top }) => at(x, top, z)),
];

const MEMORIES: Record<MemoryId, Vec3> = {
  lookout: HOMES[0]!, // the top of the mountain
  rest: at(-4.8, 0, 10.3), // a quiet corner by the wall, past the shelter
  climb: at(0.08, 0, -7), // the foot of the slab up the mountain
  edge: at(5.3, 0, 3.8), // the edge of where the troop gathers, below the north-east boulder
  watched: at(4.5, 0, -7), // open ground
};

/** Punch starts on open ground by the south wall, looking in at the mountain. */
const START = p(2.5, -10.8);

/** The seed turns the whole enclosure, so each day sees it from a new side. */
export const createMonkeyMountain = (seed: number): Layout => monkeyMountainAt(createRng(seed).range(0, Math.PI * 2));

/** Monkey Mountain turned `angle` radians: 0 is as the numbers above say (Blender's blockout, tools/blockout.ts). */
export function monkeyMountainAt(angle: number): Layout {
  const turn = turner(angle);
  const memories: Memory[] = Object.entries(MEMORIES).map(([id, spot]) => ({ id: id as MemoryId, ...turn(spot) }));
  return {
    mountain: [],
    perches: BOULDERS.map(turn),
    slabs: [...MASSIF, ...PROPS].map((slab) => turnSlab(slab, angle)),
    homes: HOMES.map(turn),
    start: turn(START),
    memories,
    turn: angle,
  };
}
