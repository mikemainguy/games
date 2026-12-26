import { mixRgb, normalMap, ormMap, paint, type Rgb, sampleHeight, scaleRgb, smoothstep, valueAt } from "../maps";
import type { PbrPreset } from "../preset";

const TAU = Math.PI * 2;
const VEIN: Rgb = [0.33, 0.34, 0.38];

/** Polished marble: warped veins (they tile: whole sine cycles per tile) under a clear coat. */
export const marble: PbrPreset = {
  kind: "pbr",
  family: "stone",
  description: "Marble: polished white stone with dark, wandering veins.",
  color: [0.93, 0.92, 0.9],
  maps: ({ noise, color, size }) => {
    const veins = sampleHeight(size, (u, v) => {
      const warp = noise.fbm(u, v, { freq: 3, octaves: 5 });
      const major = 1 - smoothstep(0, 0.1, Math.abs(Math.sin(TAU * (u + v) + warp * 3)));
      const minor = 1 - smoothstep(0, 0.05, Math.abs(Math.sin(TAU * (2 * u - v) + warp * 5)));
      return Math.min(1, major + 0.4 * minor);
    });
    return {
      albedo: paint(size, (u, v) => {
        const base = scaleRgb(color, 0.96 + 0.04 * noise.fbm(u, v, { freq: 8, octaves: 2 }));
        return [...mixRgb(base, VEIN, 0.8 * valueAt(veins, u, v)), 1];
      }),
      orm: ormMap(size, (u, v) => [1, 0.12 + 0.1 * valueAt(veins, u, v), 0]),
      normal: normalMap(veins, 0.001),
    };
  },
  setup: (m) => {
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = 0.6;
    m.clearCoat.roughness = 0.05;
  },
};

const GROUT: Rgb = [0.75, 0.73, 0.7];
const TILES = 4;
const GROUT_HALF = 0.035;

/** Glazed ceramic tiles, 4 × 4 per texture repeat, each a slightly different shade. */
export const glazedTile: PbrPreset = {
  kind: "pbr",
  family: "stone",
  description: "Glazed tile: glossy ceramic squares, each a slightly different shade, in matte grout.",
  color: [0.2, 0.5, 0.65],
  maps: ({ noise, rng, color, size }) => {
    const shade = Array.from({ length: TILES * TILES }, () => 0.88 + 0.24 * rng.next());
    const edge = (u: number, v: number) => {
      const fx = (u * TILES) % 1;
      const fy = (v * TILES) % 1;
      return Math.min(fx, 1 - fx, fy, 1 - fy);
    };
    const bevel = sampleHeight(size, (u, v) => smoothstep(GROUT_HALF, GROUT_HALF * 2.5, edge(u, v)));
    return {
      albedo: paint(size, (u, v) => {
        if (edge(u, v) < GROUT_HALF) return [...scaleRgb(GROUT, 0.9 + 0.1 * noise.simplex(u, v, 40)), 1];
        const tile = shade[Math.floor(v * TILES) * TILES + Math.floor(u * TILES)] as number;
        const pool = 0.85 + 0.15 * smoothstep(GROUT_HALF, 0.2, edge(u, v));
        return [...scaleRgb(color, tile * pool), 1];
      }),
      orm: ormMap(size, (u, v) =>
        edge(u, v) < GROUT_HALF ? [0.7, 0.9, 0] : [1, 0.06 + 0.04 * noise.fbm(u, v, { freq: 6, octaves: 2 }), 0],
      ),
      normal: normalMap(bevel, 0.015),
    };
  },
  setup: (m) => {
    m.clearCoat.isEnabled = true;
    m.clearCoat.intensity = 0.8;
    m.clearCoat.roughness = 0.03;
  },
};

const MORTAR: Rgb = [0.72, 0.68, 0.62];
const COURSES = 4;
const BRICKS = 2;
const MORTAR_HALF = 0.012;

/** Old brick in running bond: 4 courses of 2 bricks per repeat, each brick its own shade, in recessed mortar. */
export const brick: PbrPreset = {
  kind: "pbr",
  family: "stone",
  description: "Brick: running bond, each brick its own shade and wear, in recessed lime mortar.",
  color: [0.58, 0.26, 0.18],
  maps: ({ noise, rng, color, size }) => {
    const shade = Array.from({ length: COURSES * BRICKS }, () => 0.78 + 0.34 * rng.next());
    const cell = (u: number, v: number) => {
      const course = Math.floor(v * COURSES);
      const x = u * BRICKS + (course % 2 === 0 ? 0 : 0.5);
      const fx = ((x % 1) + 1) % 1;
      const fy = (v * COURSES) % 1;
      // The distance to the brick's nearest edge in texture units, so mortar is as thick between courses as between bricks.
      const edge = Math.min(fx / BRICKS, (1 - fx) / BRICKS, fy / COURSES, (1 - fy) / COURSES);
      return { index: course * BRICKS + (Math.floor(x) % BRICKS), edge };
    };
    const height = sampleHeight(size, (u, v) => {
      const { edge } = cell(u, v);
      return smoothstep(MORTAR_HALF, MORTAR_HALF * 2, edge) * (0.9 + 0.1 * noise.fbm(u, v, { freq: 16, octaves: 3 }));
    });
    return {
      albedo: paint(size, (u, v) => {
        const { index, edge } = cell(u, v);
        if (edge < MORTAR_HALF) return [...scaleRgb(MORTAR, 0.85 + 0.15 * noise.simplex(u, v, 32)), 1];
        const wear = noise.fbm(u, v, { freq: 10, octaves: 4 });
        return [...scaleRgb(color, (shade[index] as number) * (0.88 + 0.18 * wear)), 1];
      }),
      orm: ormMap(size, (u, v) => (cell(u, v).edge < MORTAR_HALF ? [0.6, 0.98, 0] : [1, 0.88, 0])),
      normal: normalMap(height, 0.02),
    };
  },
};
