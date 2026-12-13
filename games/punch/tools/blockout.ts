/**
 * Prints Monkey Mountain's layout (`?enclosure=2`, dec-8jj0qe6) as JSON, unturned (seed angle 0), for
 * Blender: the sim's pieces are the truth, and the sculpt is made over this blockout. Game axes: y up.
 *
 *   npx esbuild tools/blockout.ts --bundle --platform=node --log-level=warning | node > blockout.json
 */
import { ARENA_RADIUS, MEMORY_IDS } from "../src/sim/layout";
import { BOULDERS, MASSIF, PROPS, monkeyMountainAt } from "../src/sim/monkeyMountain";
import { planeAt } from "../src/sim/slab";
import { WALL_HEIGHT } from "../src/sim/terrain";

const unturned = monkeyMountainAt(0);
const names = ["tier-1", "tier-2", "summit", "ledge-west", "ramp-ground", "ramp-tier-2", "log", "shelter"];
const blockout = {
  arenaRadius: ARENA_RADIUS,
  wallHeight: WALL_HEIGHT,
  slabs: [...MASSIF, ...PROPS].map((slab, i) => ({
    name: names[i] ?? `slab-${i}`,
    kind: slab.kind,
    // Each footprint corner with the height of the top there.
    corners: slab.points.map((p) => ({ x: p.x, y: planeAt(slab, p.x, p.z), z: p.z })),
  })),
  boulders: BOULDERS.map((b, i) => ({ name: `boulder-${i}`, ...b })),
  homes: unturned.homes,
  memories: MEMORY_IDS.map((id, i) => ({ ...unturned.memories[i]!, id })),
  start: unturned.start,
};
console.log(JSON.stringify(blockout, null, 1));
