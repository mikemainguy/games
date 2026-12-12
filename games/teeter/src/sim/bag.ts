import type { Rng } from "@g/core";

/** The block shapes, by name. Their sizes live in shapes.ts. */
export const SHAPE_NAMES = ["cube", "plank", "slab", "ell", "wedge"] as const;
export type ShapeName = (typeof SHAPE_NAMES)[number];

/**
 * One bag holds seven blocks: two cubes, two slabs, and one each of the
 * awkward shapes. Shuffled bags keep the mix fair: a shape with one copy can
 * come at most twice in a row (the end of one bag and the start of the next).
 */
export const BAG: readonly ShapeName[] = ["cube", "cube", "slab", "slab", "plank", "ell", "wedge"];

export interface ShapeBag {
  next(): ShapeName;
}

/** Deals shapes from shuffled bags, refilling when one runs out. Everything comes from the seeded rng. */
export function createShapeBag(rng: Rng): ShapeBag {
  let bag: ShapeName[] = [];
  return {
    next() {
      if (bag.length === 0) {
        bag = [...BAG];
        for (let i = bag.length - 1; i > 0; i--) {
          const j = rng.int(0, i + 1);
          [bag[i], bag[j]] = [bag[j]!, bag[i]!];
        }
      }
      return bag.pop()!;
    },
  };
}
