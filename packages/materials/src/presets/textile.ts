import { Color3 } from "@babylonjs/core";
import { mix, mixRgb, normalMap, ormMap, paint, type Rgb, sampleHeight, scaleRgb, smoothstep, valueAt } from "../maps";
import type { PbrPreset } from "../preset";

const TAU = Math.PI * 2;
const CREAM: Rgb = [0.93, 0.87, 0.74];
const GOLD: Rgb = [0.86, 0.68, 0.3];

/** Distance (in cells) from (u, v) to the nearest centre of an n × n grid of dots, offset every other row. */
function dotDistance(u: number, v: number, n: number): number {
  const row = Math.floor(v * n);
  const shift = row % 2 === 0 ? 0 : 0.5;
  const fx = (((u * n + shift) % 1) + 1) % 1;
  const fy = (v * n) % 1;
  return Math.hypot(fx - 0.5, fy - 0.5);
}

/** A five-pointed star's mask, 1 inside, at the centre of an n × n grid (alternate rows offset). */
function starMask(u: number, v: number, n: number, radius: number): number {
  const row = Math.floor(v * n);
  const shift = row % 2 === 0 ? 0 : 0.5;
  const x = ((((u * n + shift) % 1) + 1) % 1) - 0.5;
  const y = ((v * n) % 1) - 0.5;
  const r = Math.hypot(x, y);
  const a = Math.atan2(y, x) + Math.PI / 2;
  // A star's edge: its radius swings between the outer points and the inner notches five times round.
  const edge = radius * (0.55 + 0.45 * Math.pow(Math.abs(Math.cos((a * 5) / 2)), 3));
  return 1 - smoothstep(edge - 0.02, edge + 0.02, r);
}

/**
 * Striped wallpaper: four stripe pairs per repeat (they run along V, up a wall), the light ones sprigged with
 * little diamonds, on paper with a soft mottle.
 */
export const wallpaper: PbrPreset = {
  kind: "pbr",
  family: "textile",
  description: "Wallpaper: Regency stripes along V, sprigged with diamonds, on mottled paper.",
  color: [0.62, 0.16, 0.18],
  maps: ({ noise, color, size }) => {
    const light = mixRgb(color, CREAM, 0.72);
    const pattern = sampleHeight(size, (u, v) => {
      const stripe = smoothstep(-0.08, 0.08, Math.sin(TAU * 4 * u));
      // Diamonds, centred in the light stripes, 8 to a repeat up the wall.
      const du = Math.abs(((u * 4 + 0.75) % 1) - 0.5) * 4;
      const dv = Math.abs(((v * 8) % 1) - 0.5) * 2;
      const diamond = 1 - smoothstep(0.32, 0.4, du * 0.5 + dv * 0.5);
      return stripe * (1 - diamond);
    });
    return {
      albedo: paint(size, (u, v) => {
        const mottle = 0.93 + 0.07 * noise.fbm(u, v, { freq: 6, octaves: 3 });
        return [...scaleRgb(mixRgb(color, light, valueAt(pattern, u, v)), mottle), 1];
      }),
      orm: ormMap(size, (u, v) => [1, 0.78 + 0.06 * noise.fbm(u, v, { freq: 32, octaves: 2 }), 0]),
      normal: normalMap(
        sampleHeight(size, (u, v) => 0.2 * valueAt(pattern, u, v) + 0.1 * noise.fbm(u, v, { freq: 48, octaves: 2 })),
        0.004,
      ),
    };
  },
};

/**
 * Glossy wrapping paper. The seed picks the print: candy stripes, polka dots or stars, in cream or gold on the
 * base colour (the tint), so presents from one tint still differ.
 */
export const wrappingPaper: PbrPreset = {
  kind: "pbr",
  family: "textile",
  description: "Wrapping paper: glossy, printed with stripes, dots or stars; the seed picks the print.",
  color: [0.8, 0.14, 0.2],
  maps: ({ noise, rng, color, size }) => {
    const print = Math.floor(rng.next() * 3);
    const ink = rng.next() < 0.5 ? CREAM : GOLD;
    const mask = sampleHeight(size, (u, v) => {
      if (print === 0) return smoothstep(-0.1, 0.1, Math.sin(TAU * 5 * (u + v))); // diagonal stripes: whole cycles per tile
      if (print === 1) return 1 - smoothstep(0.17, 0.2, dotDistance(u, v, 6));
      return starMask(u, v, 4, 0.32);
    });
    return {
      albedo: paint(size, (u, v) => {
        const crease = 0.96 + 0.04 * noise.fbm(u, v, { freq: 3, octaves: 3 });
        return [...scaleRgb(mixRgb(color, ink, valueAt(mask, u, v)), crease), 1];
      }),
      // Gold ink is metallic foil; cream ink and the base are glossy paper.
      orm: ormMap(size, (u, v) => {
        const m = valueAt(mask, u, v);
        return [1, mix(0.38, ink === GOLD ? 0.3 : 0.42, m), ink === GOLD ? 0.85 * m : 0];
      }),
      normal: normalMap(
        sampleHeight(size, (u, v) => 0.4 * noise.fbm(u, v, { freq: 3, octaves: 3 })),
        0.002,
      ),
    };
  },
};

/** Coarse woven sacking: a plain weave of thick, uneven threads, with a dusty sheen. */
export const burlap: PbrPreset = {
  kind: "pbr",
  family: "textile",
  description: "Burlap: a coarse plain weave of thick, uneven jute threads.",
  color: [0.64, 0.5, 0.32],
  maps: ({ noise, color, size }) => {
    const THREADS = 24;
    const weave = sampleHeight(size, (u, v) => {
      const wu = Math.sin(TAU * THREADS * u);
      const wv = Math.sin(TAU * THREADS * v);
      // Over-under: which thread is on top swaps cell by cell.
      const over = Math.sin(TAU * (THREADS / 2) * u) * Math.sin(TAU * (THREADS / 2) * v) > 0;
      const thread = over ? Math.abs(wv) : Math.abs(wu);
      return 0.5 + 0.5 * thread + 0.25 * noise.fbm(u, v, { freq: 12, stretch: over ? 4 : 0.25, octaves: 2 });
    });
    return {
      albedo: paint(size, (u, v) => {
        const h = valueAt(weave, u, v);
        const slub = 0.85 + 0.15 * noise.fbm(u, v, { freq: 5, octaves: 3 });
        return [...scaleRgb(color, (0.62 + 0.38 * Math.min(1, h)) * slub), 1];
      }),
      orm: ormMap(size, (u, v) => [0.6 + 0.4 * Math.min(1, valueAt(weave, u, v)), 0.97, 0]),
      normal: normalMap(weave, 0.02),
    };
  },
  setup: (m, _t, { color }) => {
    m.sheen.isEnabled = true;
    m.sheen.color = new Color3(...color).scale(1.3);
    m.sheen.intensity = 0.3;
  },
};
