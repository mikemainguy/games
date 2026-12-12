import { Color3 } from "@babylonjs/core";
import { normalMap, ormMap, paint, type Rgb, sampleHeight, scaleRgb, valueAt } from "../maps";
import type { PbrPreset } from "../preset";

/**
 * A lit neon tube: the glow colour is the tint, with faint bands flowing along v.
 * Add a Babylon GlowLayer to the scene for the halo.
 */
export const neonTube: PbrPreset = {
  kind: "pbr",
  family: "emissive",
  description: "Neon tube: a bright glow (the tint) with bands flowing along V.",
  color: [1, 0.2, 0.75],
  maps: ({ noise, color, size }) => ({
    emissive: paint(size, (u, v) => [...scaleRgb(color, 0.8 + 0.2 * noise.fbm(u, v, { freq: 1, stretch: 4, octaves: 2 })), 1]),
    orm: ormMap(size, () => [1, 0.15, 0]),
  }),
  setup: (m, _t, { color }) => {
    m.albedoColor = new Color3(...scaleRgb(color, 0.15));
    m.emissiveColor = Color3.White();
    m.emissiveIntensity = 1.4;
  },
  motion: { scroll: { maps: ["emissive"], velocity: [0, 0.4] }, pulse: { min: 1.2, max: 1.5, hz: 0.6 } },
};

const BOARD: Rgb = [0.04, 0.16, 0.09];
const COPPER: Rgb = [0.6, 0.48, 0.3];
const GRID = 8;
const HALF_WIDTH = 0.08;
const PAD = 0.2;

/** Trace layout for one tile: which grid nodes exist and which link right and down. Exported for tests. */
export function circuitLayout(next: () => number, grid = GRID) {
  const node = Array.from({ length: grid * grid }, () => next() < 0.65);
  const pad = node.map((n) => n && next() < 0.3);
  const at = (x: number, y: number) => ((y + grid) % grid) * grid + ((x + grid) % grid);
  const right = node.map((n, i) => n && !!node[at((i % grid) + 1, Math.floor(i / grid))] && next() < 0.55);
  const down = node.map((n, i) => n && !!node[at(i % grid, Math.floor(i / grid) + 1)] && next() < 0.55);
  /** 0 = board, 1 = trace, 2 = pad, at (u, v). */
  return (u: number, v: number): 0 | 1 | 2 => {
    const gx = u * grid;
    const gy = v * grid;
    const cx = Math.floor(gx);
    const cy = Math.floor(gy);
    const fx = gx - cx;
    const fy = gy - cy;
    const i = at(cx, cy);
    if (pad[i] && Math.hypot(fx - 0.5, fy - 0.5) < PAD) return 2;
    const onRow = Math.abs(fy - 0.5) < HALF_WIDTH;
    const onCol = Math.abs(fx - 0.5) < HALF_WIDTH;
    if (onRow && (fx >= 0.5 ? right[i] : right[at(cx - 1, cy)])) return 1;
    if (onCol && (fy >= 0.5 ? down[i] : down[at(cx, cy - 1)])) return 1;
    if (node[i] && onRow && onCol) return 1;
    return 0;
  };
}

/** A circuit board whose traces glow and pulse; the glow colour is the tint. */
export const circuitry: PbrPreset = {
  kind: "pbr",
  family: "emissive",
  description: "Glowing circuitry: copper traces on a dark board, pulsing with light.",
  color: [0.25, 1, 0.65],
  maps: ({ rng, color, size }) => {
    const layout = circuitLayout(() => rng.next());
    const kind = sampleHeight(size, (u, v) => layout(u, v));
    const at = (u: number, v: number) => valueAt(kind, u, v);
    return {
      albedo: paint(size, (u, v) => [...(at(u, v) > 0 ? COPPER : BOARD), 1]),
      emissive: paint(size, (u, v) => [...scaleRgb(color, at(u, v) === 2 ? 1 : at(u, v) === 1 ? 0.7 : 0), 1]),
      orm: ormMap(size, (u, v) => (at(u, v) > 0 ? [1, 0.3, 1] : [1, 0.6, 0])),
      normal: normalMap(sampleHeight(size, (u, v) => Math.min(1, at(u, v))), 0.002),
    };
  },
  setup: (m) => {
    m.emissiveColor = Color3.White();
  },
  motion: { pulse: { min: 0.35, max: 1.4, hz: 0.7 } },
};
