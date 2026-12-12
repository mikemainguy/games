import { Color3 } from "@babylonjs/core";
import { mixRgb, normalMap, ormMap, paint, sampleHeight, smoothstep, valueAt } from "../maps";
import type { PbrPreset } from "../preset";
import { seeThrough } from "./glass";

/** Rippling water: a see-through surface whose ripples drift. */
export const water: PbrPreset = {
  kind: "pbr",
  family: "liquid",
  description: "Water: a see-through, rippling surface whose waves drift.",
  color: [0.05, 0.3, 0.38],
  maps: ({ noise, size }) => ({
    orm: ormMap(size, () => [1, 0.04, 0]),
    normal: normalMap(sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 4, octaves: 5 })), 0.02),
  }),
  setup: (m, _t, { color }) => {
    m.albedoColor = new Color3(...color);
    seeThrough(m, 0.8);
  },
  motion: { scroll: { maps: ["normal"], velocity: [0.02, 0.035] } },
};

/**
 * Ice: pale and see-through, with white crack lines and frost. Alpha-blended
 * rather than refractive: refraction of a sky-only environment looks down into
 * the dark ground and turns ice grey.
 */
export const ice: PbrPreset = {
  kind: "pbr",
  family: "liquid",
  description: "Ice: pale and see-through, with white cracks and frost.",
  color: [0.75, 0.9, 0.98],
  maps: ({ noise, color, size }) => {
    const cracks = sampleHeight(size, (u, v) => {
      const big = noise.worley(u, v, 6);
      const small = noise.worley(u + 0.5, v + 0.25, 17);
      return Math.max(1 - smoothstep(0, 0.035, big.f2 - big.f1), 0.5 * (1 - smoothstep(0, 0.03, small.f2 - small.f1)));
    });
    const frost = sampleHeight(size, (u, v) => 0.5 + 0.5 * noise.fbm(u, v, { freq: 10, octaves: 3 }));
    const height = sampleHeight(size, (u, v) => -0.5 * valueAt(cracks, u, v) + 0.1 * valueAt(frost, u, v));
    return {
      albedo: paint(size, (u, v) => [...mixRgb(color, [1, 1, 1], 0.7 * valueAt(cracks, u, v) + 0.15 * valueAt(frost, u, v)), 1]),
      orm: ormMap(size, (u, v) => [1, 0.08 + 0.4 * valueAt(cracks, u, v) + 0.1 * valueAt(frost, u, v), 0]),
      normal: normalMap(height, 0.015),
    };
  },
  setup: (m) => seeThrough(m, 0.7),
};
