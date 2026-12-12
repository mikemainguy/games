import { mixRgb, normalMap, ormMap, paint, type Rgb, sampleHeight, scaleRgb, smoothstep, valueAt } from "../maps";
import type { PbrPreset } from "../preset";

/** Fine streaks along u, the way a brushed sheet looks. */
export const brushedSteel: PbrPreset = {
  kind: "pbr",
  family: "metallic",
  description: "Brushed steel: fine streaks along U with an anisotropic sheen.",
  color: [0.78, 0.79, 0.8],
  maps: ({ noise, color, size }) => {
    const streak = sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 1, stretch: 64, octaves: 3 }));
    const blotch = sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 4 }));
    return {
      albedo: paint(size, (u, v) => [...scaleRgb(color, 0.92 + 0.08 * valueAt(streak, u, v)), 1]),
      orm: ormMap(size, (u, v) => [1, 0.3 + 0.1 * valueAt(streak, u, v) + 0.06 * valueAt(blotch, u, v), 1]),
      normal: normalMap(streak, 0.004),
    };
  },
  setup: (m) => {
    m.anisotropy.isEnabled = true;
    m.anisotropy.intensity = 0.7;
  },
};

/** Near-mirror gold with faint polishing swirls. */
export const polishedGold: PbrPreset = {
  kind: "pbr",
  family: "metallic",
  description: "Polished gold: a near-mirror finish with faint swirls.",
  color: [1, 0.78, 0.34],
  maps: ({ noise, color, size }) => {
    const swirl = sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 3, octaves: 3 }));
    return {
      albedo: paint(size, (u, v) => [...scaleRgb(color, 0.97 + 0.03 * valueAt(swirl, u, v)), 1]),
      orm: ormMap(size, (u, v) => [1, 0.1 + 0.05 * valueAt(swirl, u, v), 1]),
      normal: normalMap(swirl, 0.002),
    };
  },
};

/** Overlapping round hammer dents. */
export const hammeredCopper: PbrPreset = {
  kind: "pbr",
  family: "metallic",
  description: "Hammered copper: overlapping round dents with a darker tarnish.",
  color: [0.95, 0.6, 0.45],
  maps: ({ noise, color, size }) => {
    const dent = (u: number, v: number) =>
      0.6 * smoothstep(0, 0.8, noise.worley(u, v, 7).f1) + 0.4 * smoothstep(0, 0.8, noise.worley(u + 0.37, v + 0.61, 11).f1);
    const height = sampleHeight(size, dent);
    return {
      albedo: paint(size, (u, v) => {
        const tarnish = 0.5 + 0.5 * noise.fbm(u, v, { freq: 3 });
        return [...scaleRgb(color, (0.7 + 0.3 * valueAt(height, u, v)) * (0.8 + 0.2 * tarnish)), 1];
      }),
      orm: ormMap(size, (u, v) => [0.8 + 0.2 * valueAt(height, u, v), 0.38 - 0.16 * valueAt(height, u, v), 1]),
      normal: normalMap(height, 0.025),
    };
  },
};

const RUST_DARK: Rgb = [0.3, 0.13, 0.06];
const RUST_ORANGE: Rgb = [0.62, 0.3, 0.1];

/** Bare iron eaten by flaky rust patches; the rust is rough and not metallic. */
export const rustedIron: PbrPreset = {
  kind: "pbr",
  family: "metallic",
  description: "Rusted iron: bare metal under rough, flaky rust patches.",
  color: [0.46, 0.47, 0.49],
  maps: ({ noise, color, size }) => {
    const rust = sampleHeight(size, (u, v) => smoothstep(-0.05, 0.3, noise.fbm(u, v, { freq: 3, octaves: 5 })));
    const height = sampleHeight(size, (u, v) => valueAt(rust, u, v) * 0.5 + 0.15 * noise.fbm(u, v, { freq: 24, octaves: 2 }));
    return {
      albedo: paint(size, (u, v) => {
        const tone = mixRgb(RUST_DARK, RUST_ORANGE, 0.5 + 0.5 * noise.fbm(u, v, { freq: 12 }));
        return [...mixRgb(scaleRgb(color, 0.9 + 0.1 * noise.simplex(u, v, 30)), tone, valueAt(rust, u, v)), 1];
      }),
      orm: ormMap(size, (u, v) => [1 - 0.2 * valueAt(rust, u, v), 0.4 + 0.52 * valueAt(rust, u, v), 1 - valueAt(rust, u, v)]),
      normal: normalMap(height, 0.02),
    };
  },
};
