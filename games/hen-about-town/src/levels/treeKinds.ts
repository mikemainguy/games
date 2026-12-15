import made from "./trees.json";

/**
 * The trees (EZ-Tree presets, grown by scripts/trees.mjs): each one's GLB is assets/tree-<kind>.glb. In trees.json,
 * pasted from the script's output, not written by hand: each kind's height (`h`), its trunk's radius at the ground,
 * how high the trunk is bare of leaves (`clear`) and its crown's radius, in metres, before a level scales it.
 */
export interface TreeShape {
  h: number;
  trunk: number;
  clear: number;
  crown: number;
}

export type TreeKind = keyof typeof made;
export const TREE_KINDS: Readonly<Record<TreeKind, TreeShape>> = made;

/** A trunk's body (pri-zwekg6t): never thinner than this, so a sapling still stops her. */
export const MIN_TRUNK = 0.12;

/** How a level's tree stands: its kind's shape at its scale, and how far round it's turned (radians). */
export function treeShape(kind: TreeKind, scale = 1): TreeShape {
  const s = TREE_KINDS[kind];
  return { h: s.h * scale, trunk: s.trunk * scale, clear: s.clear * scale, crown: s.crown * scale };
}

/** How high a trunk's body reaches: to where the crown starts, or 40% of the way up, whichever is higher. */
export const trunkHeight = (s: TreeShape) => Math.max(s.clear, 0.4 * s.h);
