import type { ShapeName } from "../sim/bag";
import type { Phase } from "../sim/world";

/** Centimetres as metres, e.g. 234 → "2.34 m". */
export const formatHeight = (centimetres: number) => `${(centimetres / 100).toFixed(2)} m`;

export const SHAPE_LABELS: Record<ShapeName, string> = {
  cube: "cube",
  plank: "plank",
  slab: "slab",
  ell: "L block",
  wedge: "wedge",
};

export interface HudState {
  phase: Phase;
  /** The tower now and this run's best, in centimetres. */
  height: number;
  runBest: number;
  /** The best ever, in centimetres. */
  best: number | undefined;
  placed: number;
  nextShape: ShapeName;
  controls: "keys" | "touch";
}

/** The status line at the top and the stats line at the bottom. */
export function hudText({ phase, height, runBest, best, placed, nextShape, controls }: HudState): [string, string] {
  const status =
    phase === "lost"
      ? "A block fell off!"
      : controls === "touch"
        ? "Drag to move · Turn · Drop"
        : "Move: arrows/WASD · Turn: Q/E · Drop: Space · View: Z/C or right-drag";
  const stats = [
    `Height ${formatHeight(height)}`,
    `Run best ${formatHeight(runBest)}`,
    ...(best === undefined ? [] : [`Best ${formatHeight(best)}`]),
    `Blocks ${placed}`,
    `Next: ${SHAPE_LABELS[nextShape]}`,
  ].join(" · ");
  return [status, stats];
}
