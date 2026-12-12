import { createRng } from "@g/core";
import { createNoise4D } from "simplex-noise";

export interface FbmOptions {
  /** Cycles across the tile along u (and v unless `stretch` is set). */
  freq: number;
  /** Layers of detail, each at double the frequency. Default 4. */
  octaves?: number;
  /** Amplitude kept per octave. Default 0.5. */
  gain?: number;
  /** v frequency = freq × stretch. Below 1 streaks along v, above 1 along u. Default 1. */
  stretch?: number;
}

export interface Cell {
  /** Distance to the nearest feature point, in cell widths. */
  f1: number;
  /** Distance to the second-nearest feature point. f2 − f1 is near 0 on cell borders. */
  f2: number;
  /** A stable random number in [0, 1) for the nearest cell. */
  id: number;
}

/** Seeded noise that tiles: every function wraps at u = 0/1 and v = 0/1. */
export interface Noise {
  /** Simplex noise in [-1, 1]; fu, fv are cycles across the tile. */
  simplex(u: number, v: number, fu: number, fv?: number): number;
  /** Fractal (summed-octave) simplex noise, roughly in [-1, 1]. */
  fbm(u: number, v: number, options: FbmOptions): number;
  /** Ridged fractal noise in [0, 1]: sharp crests where simplex crosses zero. */
  ridged(u: number, v: number, options: FbmOptions): number;
  /** Cellular (Worley) noise on a `cells` × `cells` grid. */
  worley(u: number, v: number, cells: number): Cell;
}

const TAU = Math.PI * 2;

/**
 * Creates tileable noise for one seed. Simplex is sampled in 4D on a torus
 * (u and v each map to a circle), so it repeats seamlessly with no visible seam.
 * The same seed always gives the same values.
 */
export function createNoise(seed: number): Noise {
  const rng = createRng(seed);
  const noise4 = createNoise4D(() => rng.next());
  const cellSalt = rng.next() * 1e6;

  const simplex = (u: number, v: number, fu: number, fv = fu): number => {
    const ru = fu / TAU;
    const rv = fv / TAU;
    const a = u * TAU;
    const b = v * TAU;
    return noise4(Math.cos(a) * ru, Math.sin(a) * ru, Math.cos(b) * rv, Math.sin(b) * rv);
  };

  const layered = (u: number, v: number, options: FbmOptions, shape: (n: number) => number): number => {
    const { freq, octaves = 4, gain = 0.5, stretch = 1 } = options;
    let sum = 0;
    let amp = 1;
    let norm = 0;
    let f = freq;
    for (let i = 0; i < octaves; i++) {
      sum += shape(simplex(u, v, f, f * stretch)) * amp;
      norm += amp;
      amp *= gain;
      f *= 2;
    }
    return sum / norm;
  };

  // A per-cell hash, so feature points are stable without storing a grid.
  const hash = (x: number, y: number, k: number): number => {
    const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7 + cellSalt) * 43758.5453;
    return s - Math.floor(s);
  };

  const worley = (u: number, v: number, cells: number): Cell => {
    const x = u * cells;
    const y = v * cells;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    let f1 = Infinity;
    let f2 = Infinity;
    let id = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gx = cx + dx;
        const gy = cy + dy;
        // Wrap the cell index so the pattern tiles.
        const wx = ((gx % cells) + cells) % cells;
        const wy = ((gy % cells) + cells) % cells;
        const px = gx + hash(wx, wy, 1);
        const py = gy + hash(wx, wy, 2);
        const d = Math.hypot(px - x, py - y);
        if (d < f1) {
          f2 = f1;
          f1 = d;
          id = hash(wx, wy, 3);
        } else if (d < f2) {
          f2 = d;
        }
      }
    }
    return { f1, f2, id };
  };

  return {
    simplex,
    fbm: (u, v, options) => layered(u, v, options, (n) => n),
    ridged: (u, v, options) => layered(u, v, options, (n) => 1 - Math.abs(n)),
    worley,
  };
}
