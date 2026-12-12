import { createNoise } from "./noise";
import { clamp01, mixRgb, type Rgb, smoothstep } from "./maps";

/** A sea of clouds below the horizon, so a downward-looking camera sees more than a flat colour. */
export interface CloudSea {
  /** Sunlit cloud tops. */
  color: Rgb;
  /** Cloud in its own shade, on the side away from the sun. */
  shadow: Rgb;
  /** What shows through the gaps, far below. */
  gap: Rgb;
  /** 0 is clear, 1 solid. Default 0.6. */
  cover?: number;
  /** Larger values give smaller, more numerous clouds. Default 1. */
  scale?: number;
}

/** Thin streaks of high cloud above the horizon. */
export interface Wisps {
  color: Rgb;
  /** 0 is none, 1 heavy. Default 0.35. */
  cover?: number;
}

export interface SkyFeatures {
  cloudSea?: CloudSea;
  wisps?: Wisps;
  /** Star brightness, 0 (none) to 1; they fade towards the horizon and near the sun. */
  stars?: number;
  /** Seeds the clouds and stars. Default 1. */
  seed?: number;
}

export interface SkyBase {
  zenith: Rgb;
  horizon: Rgb;
  ground: Rgb;
  sun: readonly [number, number, number];
  sunColor: Rgb;
}

/** Noise values sit mostly within 0.5 ± 0.2, so cover maps onto a threshold around the middle. */
const threshold = (cover: number) => 0.5 + (0.5 - cover) * 0.5;

/** Returns the sky's colour for a normalised direction. Built once per sky: it seeds its own noise. */
export function skyShader(base: SkyBase, { cloudSea, wisps, stars = 0, seed = 1 }: SkyFeatures = {}): (x: number, y: number, z: number) => Rgb {
  const noise = createNoise(seed);
  const len = Math.hypot(base.sun[0], base.sun[1], base.sun[2]) || 1;
  const sun = [base.sun[0] / len, base.sun[1] / len, base.sun[2] / len] as const;
  const flat = Math.hypot(sun[0], sun[2]) || 1;
  // Clouds are shaded by sampling a little towards the sun: denser there means this point is in shade.
  const toSun = [(sun[0] / flat) * 0.03, (sun[2] / flat) * 0.03] as const;
  const density = (u: number, v: number, cover: number) => {
    const t = threshold(cover);
    return smoothstep(t - 0.06, t + 0.1, noise.fbm(u, v, { freq: 3, octaves: 5 }) * 0.5 + 0.5);
  };
  const hash = (a: number, b: number, c: number, k: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7 + k * 19.3 + seed * 3.1) * 43758.5453;
    return s - Math.floor(s);
  };

  return (x, y, z) => {
    let color = y >= 0 ? mixRgb(base.horizon, base.zenith, smoothstep(0, 0.6, y)) : mixRgb(base.horizon, base.ground, smoothstep(0, 0.25, -y));
    const cos = x * sun[0] + y * sun[1] + z * sun[2];

    if (cloudSea && y < 0) {
      // Project onto a plane far below, so clouds shrink towards the horizon like a real cloud deck.
      const k = (0.08 * (cloudSea.scale ?? 1)) / Math.max(-y, 0.03);
      const [u, v] = [x * k, z * k];
      const cover = cloudSea.cover ?? 0.6;
      const here = density(u, v, cover);
      const lit = clamp01(0.6 + (here - density(u + toSun[0], v + toSun[1], cover)) * 3);
      const sea = mixRgb(cloudSea.gap, mixRgb(cloudSea.shadow, cloudSea.color, lit), here);
      color = mixRgb(color, sea, smoothstep(0, 0.35, -y)); // haze at the horizon hides the far detail
    }
    if (y > 0) {
      if (stars > 0) {
        const g = 60;
        const [cx, cy, cz] = [Math.floor(x * g), Math.floor(y * g), Math.floor(z * g)];
        if (hash(cx, cy, cz, 0) < 0.08) {
          const d = Math.hypot(x * g - cx - hash(cx, cy, cz, 1), y * g - cy - hash(cx, cy, cz, 2), z * g - cz - hash(cx, cy, cz, 3));
          const twinkle = smoothstep(0.45, 0.1, d) * (0.4 + 0.6 * hash(cx, cy, cz, 4)) * stars;
          const visible = twinkle * smoothstep(0.05, 0.4, y) * (1 - smoothstep(0.6, 0.95, cos));
          color = mixRgb(color, [1, 1, 1], visible);
        }
      }
      if (wisps) {
        const k = 0.05 / Math.max(y, 0.03);
        const n = noise.fbm(x * k + 0.37, z * k + 0.61, { freq: 2, octaves: 4, stretch: 0.3 }) * 0.5 + 0.5;
        const t = threshold(wisps.cover ?? 0.35);
        color = mixRgb(color, wisps.color, smoothstep(t, t + 0.2, n) * smoothstep(0.02, 0.3, y) * 0.8);
      }
    }
    // A small bright disc plus a soft glow, so metals catch a highlight.
    const glow = smoothstep(0.99, 0.997, cos) + 0.5 * Math.pow(clamp01(cos), 24);
    return [clamp01(color[0] + base.sunColor[0] * glow), clamp01(color[1] + base.sunColor[1] * glow), clamp01(color[2] + base.sunColor[2] * glow)];
  };
}
