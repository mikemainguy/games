import { Color3 } from "@babylonjs/core";
import { mix, mixRgb, normalMap, ormMap, paint, type Rgb, sampleHeight, scaleRgb, smoothstep, valueAt } from "../maps";
import type { PbrPreset } from "../preset";

/** Growth rings across v (they tile: 6 whole rings per tile), warped, with pores streaking along u. */
export const woodGrain: PbrPreset = {
  kind: "pbr",
  family: "organic",
  description: "Wood grain: warped growth rings with fine pores running along U.",
  color: [0.66, 0.45, 0.26],
  maps: ({ noise, color, size }) => {
    const late = sampleHeight(size, (u, v) => {
      const warp = noise.fbm(u, v, { freq: 2, stretch: 0.5, octaves: 3 });
      const t = v * 6 + warp * 1.2;
      return Math.pow(t - Math.floor(t), 4);
    });
    const pores = sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 4, stretch: 16, octaves: 2 }));
    const dark = scaleRgb(color, 0.5);
    const height = sampleHeight(size, (u, v) => -0.3 * valueAt(late, u, v) + 0.1 * valueAt(pores, u, v));
    return {
      albedo: paint(size, (u, v) => [...mixRgb(color, dark, 0.75 * valueAt(late, u, v) + 0.15 * valueAt(pores, u, v)), 1]),
      orm: ormMap(size, (u, v) => [1, 0.55 + 0.15 * valueAt(late, u, v), 0]),
      normal: normalMap(height, 0.01),
    };
  },
};

/** Soft clumps of moss with a velvety sheen. */
export const moss: PbrPreset = {
  kind: "pbr",
  family: "organic",
  description: "Moss: soft, clumpy and velvety.",
  color: [0.3, 0.45, 0.12],
  maps: ({ noise, color, size }) => {
    const clumps = sampleHeight(size, (u, v) => 0.5 + 0.5 * noise.fbm(u, v, { freq: 6, octaves: 5 }));
    const fine = sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 48, octaves: 2 }));
    const light: Rgb = [color[0] * 1.35 + 0.05, color[1] * 1.3, color[2] * 1.1];
    const height = sampleHeight(size, (u, v) => 0.6 * valueAt(clumps, u, v) + 0.25 * valueAt(fine, u, v));
    return {
      albedo: paint(size, (u, v) => {
        const c = mixRgb(scaleRgb(color, 0.45), light, valueAt(clumps, u, v));
        return [...scaleRgb(c, 0.85 + 0.15 * valueAt(fine, u, v)), 1];
      }),
      orm: ormMap(size, (u, v) => [0.55 + 0.45 * valueAt(clumps, u, v), 0.95, 0]),
      normal: normalMap(height, 0.03),
    };
  },
  setup: (m, _t, { color }) => {
    m.sheen.isEnabled = true;
    m.sheen.color = new Color3(...color).scale(1.6);
    m.sheen.intensity = 0.6;
  },
};

/** Pebbled hide: Voronoi cells with creases between them. */
export const leather: PbrPreset = {
  kind: "pbr",
  family: "organic",
  description: "Leather: a pebbled grain with creases and worn patches.",
  color: [0.42, 0.24, 0.14],
  maps: ({ noise, color, size }) => {
    const pebble = sampleHeight(size, (u, v) => {
      const { f1, f2 } = noise.worley(u, v, 28);
      return smoothstep(0, 0.3, f2 - f1);
    });
    const wear = sampleHeight(size, (u, v) => 0.5 + 0.5 * noise.fbm(u, v, { freq: 3 }));
    return {
      albedo: paint(size, (u, v) => {
        const h = valueAt(pebble, u, v);
        const w = valueAt(wear, u, v);
        return [...scaleRgb(color, (0.7 + 0.3 * h) * mix(0.85, 1.15, w)), 1];
      }),
      orm: ormMap(size, (u, v) => [0.7 + 0.3 * valueAt(pebble, u, v), 0.62 - 0.2 * valueAt(wear, u, v), 0]),
      normal: normalMap(pebble, 0.015),
    };
  },
  setup: (m, _t, { color }) => {
    m.sheen.isEnabled = true;
    m.sheen.color = new Color3(...color).scale(1.5);
    m.sheen.intensity = 0.25;
  },
};

const LICHEN: Rgb = [0.5, 0.55, 0.4];

/** Deep vertical furrows between plates, with lichen patches. Ridges run along v. */
export const bark: PbrPreset = {
  kind: "pbr",
  family: "organic",
  description: "Bark: deep furrows along V between rough plates, with lichen.",
  color: [0.36, 0.26, 0.18],
  maps: ({ noise, color, size }) => {
    const plates = sampleHeight(size, (u, v) => {
      const ridge = noise.ridged(u, v, { freq: 10, stretch: 0.2, octaves: 4 });
      return 1 - smoothstep(0.75, 1, ridge) + 0.15 * noise.fbm(u, v, { freq: 20, stretch: 0.5, octaves: 2 });
    });
    const lichen = sampleHeight(size, (u, v) => smoothstep(0.3, 0.6, noise.fbm(u, v, { freq: 3, octaves: 4 })));
    return {
      albedo: paint(size, (u, v) => {
        const h = valueAt(plates, u, v);
        const c = mixRgb(scaleRgb(color, 0.35), color, Math.min(1, h));
        return [...mixRgb(c, LICHEN, 0.6 * valueAt(lichen, u, v) * Math.min(1, h)), 1];
      }),
      orm: ormMap(size, (u, v) => [0.4 + 0.6 * Math.min(1, valueAt(plates, u, v)), 0.92, 0]),
      normal: normalMap(plates, 0.04),
    };
  },
};

const BOARDS = 4;
const SEAM = 0.008;

/**
 * Floorboards: four boards per repeat, running along U, each its own shade with its own long, gentle grain, a butt
 * joint somewhere along it, and dark seams between.
 */
export const planks: PbrPreset = {
  kind: "pbr",
  family: "organic",
  description: "Planks: boards along U with soft grain, each its own shade, with seams and butt joints.",
  color: [0.62, 0.42, 0.25],
  maps: ({ noise, rng, color, size }) => {
    // Boards are long: only some have a butt joint in a repeat.
    const boards = Array.from({ length: BOARDS }, () => ({ shade: 0.86 + 0.24 * rng.next(), joint: rng.next(), jointed: rng.next() < 0.5, grain: rng.next() * 10 }));
    const at = (u: number, v: number) => {
      const i = Math.min(BOARDS - 1, Math.floor(v * BOARDS));
      const b = boards[i]!;
      const across = v * BOARDS - i; // 0..1 across the board
      const along = (((u - b.joint) % 1) + 1) % 1; // 0 at its butt joint
      const seam = Math.min(across, 1 - across) / BOARDS;
      const joint = b.jointed ? Math.min(along, 1 - along) * 0.5 : 1;
      return { b, across, gap: Math.min(seam, joint) };
    };
    const height = sampleHeight(size, (u, v) => smoothstep(0, SEAM, at(u, v).gap));
    const grain = sampleHeight(size, (u, v) => {
      const { b, across } = at(u, v);
      // Rings: a few soft bands across each board, warped along it; and fine streaks.
      const warp = noise.fbm(u, v, { freq: 2, stretch: 0.25, octaves: 3 });
      const rings = 0.5 + 0.5 * Math.sin((across * 3 + warp * 1.5 + b.grain) * Math.PI * 2);
      const streaks = noise.fbm(u, v, { freq: 6, stretch: 24, octaves: 2 });
      return 0.35 * Math.pow(rings, 3) + 0.4 * (0.5 + 0.5 * streaks);
    });
    const dark = scaleRgb(color, 0.7);
    return {
      albedo: paint(size, (u, v) => {
        const { b, gap } = at(u, v);
        if (gap < SEAM * 0.5) return [...scaleRgb(color, 0.4), 1];
        return [...scaleRgb(mixRgb(color, dark, valueAt(grain, u, v)), b.shade), 1];
      }),
      orm: ormMap(size, (u, v) => [at(u, v).gap < SEAM ? 0.5 : 1, 0.62 + 0.12 * valueAt(grain, u, v), 0]),
      normal: normalMap(height, 0.01),
    };
  },
};
