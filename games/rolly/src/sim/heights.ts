/**
 * The level's rounded shape (outline.ts) sampled on a regular grid, for the physics heightfield.
 * Pure numbers, no Babylon.
 */
import { CELL, type Level } from "./level";
import { CORNER, type Outline, PIT, createOutline } from "./outline";

export { CORNER, PIT, ROUND } from "./outline";
/** Height samples per cell along each axis: 0.1 units apart. */
export const SAMPLES_PER_CELL = 20;
/** The island's visible base: where the side walls stop. */
export const BASE_Y = -1;

export interface HeightGrid {
  numX: number;
  numZ: number;
  sizeX: number;
  sizeZ: number;
  /** Distance between neighbouring samples. */
  step: number;
  /** World x of sample column i, and z of sample row j (row 0 is the south, min z). */
  x(i: number): number;
  z(j: number): number;
  /** Heights, row by row from the south: index j * numX + i. */
  heights: Float32Array;
  /** The exact shape the samples come from. */
  outline: Outline;
}

export interface SampleOptions {
  perCell?: number;
  /** Radius of the vertical edges; 0 keeps square corners. Under half a block (CELL / 2). */
  corner?: number;
}

/** Samples the level on a regular grid covering the island and a one-cell pit border. */
export function sampleLevel(level: Level, { perCell = SAMPLES_PER_CELL, corner = CORNER }: SampleOptions = {}): HeightGrid {
  const outline = createOutline(level, corner);
  const sizeX = (level.cols + 2) * CELL;
  const sizeZ = (level.rows + 2) * CELL;
  const numX = (level.cols + 2) * perCell + 1;
  const numZ = (level.rows + 2) * perCell + 1;
  const step = CELL / perCell;
  const x = (i: number) => -sizeX / 2 + i * step;
  const z = (j: number) => -sizeZ / 2 + j * step;
  const heights = new Float32Array(numX * numZ);
  for (let j = 0; j < numZ; j++) {
    for (let i = 0; i < numX; i++) {
      // Only samples on a block-edge line need the careful lookup (the higher side wins there).
      const onEdge = i % perCell === 0 || j % perCell === 0;
      const tier = onEdge ? outline.tierAt(x(i), z(j)) : outline.tierInside(x(i), z(j));
      heights[j * numX + i] = tier < 0 ? PIT : outline.height(tier, x(i), z(j));
    }
  }
  return { numX, numZ, sizeX, sizeZ, step, x, z, heights, outline };
}

/** The heights in Babylon's heightfield layout: one row per z sample starting at max z, x increasing along a row. */
export function babylonHeightFieldData({ numX, numZ, heights }: HeightGrid): Float32Array {
  const data = new Float32Array(numX * numZ);
  for (let j = 0; j < numZ; j++) data.set(heights.subarray(j * numX, (j + 1) * numX), (numZ - 1 - j) * numX);
  return data;
}
