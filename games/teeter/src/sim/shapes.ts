import type { ShapeName } from "./bag";

/** A box part of a shape: its size and where its centre sits in the shape's frame. */
export interface BoxPart {
  size: readonly [number, number, number];
  at: readonly [number, number, number];
}

export interface ShapeSpec {
  /** Boxes, or a wedge (a right-triangle prism). */
  parts: readonly BoxPart[];
  wedge?: { width: number; height: number; depth: number };
  /** Half the shape's height: how far it reaches below its centre. */
  halfHeight: number;
  /** Mass in kg: its volume at a density of 1. */
  mass: number;
}

const box = (w: number, h: number, d: number, at: readonly [number, number, number] = [0, 0, 0]): BoxPart => ({
  size: [w, h, d],
  at,
});
const volume = (parts: readonly BoxPart[]) => parts.reduce((sum, { size: [w, h, d] }) => sum + w * h * d, 0);

const WEDGE = { width: 1.6, height: 1, depth: 1 };
const ELL = [box(2, 0.8, 0.8, [0, -0.4, 0]), box(0.8, 0.8, 0.8, [-0.6, 0.4, 0])];

/** Every shape is centred on its bounding box, so the dropper can hang it by its middle. */
export const SHAPES: Record<ShapeName, ShapeSpec> = {
  cube: { parts: [box(1, 1, 1)], halfHeight: 0.5, mass: 1 },
  plank: { parts: [box(3, 0.4, 0.6)], halfHeight: 0.2, mass: volume([box(3, 0.4, 0.6)]) },
  slab: { parts: [box(2, 0.4, 2)], halfHeight: 0.2, mass: volume([box(2, 0.4, 2)]) },
  ell: { parts: ELL, halfHeight: 0.8, mass: volume(ELL) },
  wedge: { parts: [], wedge: WEDGE, halfHeight: WEDGE.height / 2, mass: (WEDGE.width * WEDGE.height * WEDGE.depth) / 2 },
};

/**
 * The wedge's six corners: a right triangle (square corner at -x, bottom)
 * pushed out along z, centred on its bounding box.
 */
export function wedgeCorners({ width, height, depth }: { width: number; height: number; depth: number }): [number, number, number][] {
  const [x, y, z] = [width / 2, height / 2, depth / 2];
  return [-z, z].flatMap((zz) => [
    [-x, -y, zz],
    [x, -y, zz],
    [-x, y, zz],
  ]) as [number, number, number][];
}
