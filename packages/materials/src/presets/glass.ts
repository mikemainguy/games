import { Color3, Material, type PBRMaterial } from "@babylonjs/core";
import { normalMap, ormMap, paint, type Rgb, sampleHeight, scaleRgb, valueAt } from "../maps";
import type { PbrPreset } from "../preset";

const TAU = Math.PI * 2;

/** See-through by alpha blending, which shows whatever is behind; reflections stay at full strength. */
export function seeThrough(m: PBRMaterial, alpha: number): void {
  m.alpha = alpha;
  m.transparencyMode = Material.MATERIAL_ALPHABLEND;
  m.useRadianceOverAlpha = true;
  m.useSpecularOverAlpha = true;
}

/** Solid refraction: bends the environment through the body, like a gem or a block of ice. */
export function refractive(m: PBRMaterial, color: Rgb, ior: number): void {
  m.subSurface.isRefractionEnabled = true;
  m.subSurface.refractionIntensity = 1;
  m.subSurface.indexOfRefraction = ior;
  m.subSurface.tintColor = new Color3(...color);
}

/** Clear window glass with a faint waviness. */
export const clearGlass: PbrPreset = {
  kind: "pbr",
  family: "glass",
  description: "Clear glass: see-through, with sharp reflections and a faint waviness.",
  color: [0.95, 0.97, 1],
  maps: ({ noise, size }) => ({
    orm: ormMap(size, () => [1, 0.03, 0]),
    normal: normalMap(sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 2, octaves: 2 })), 0.003),
  }),
  setup: (m, _t, { color }) => {
    m.albedoColor = new Color3(...color);
    seeThrough(m, 0.12);
  },
};

/** Sandblasted glass: milky and blurred. */
export const frostedGlass: PbrPreset = {
  kind: "pbr",
  family: "glass",
  description: "Frosted glass: milky, softly blurred reflections with a fine grain.",
  color: [0.9, 0.95, 1],
  maps: ({ noise, color, size }) => {
    const grain = sampleHeight(size, (u, v) => noise.fbm(u, v, { freq: 32, octaves: 2 }));
    return {
      albedo: paint(size, (u, v) => [...scaleRgb(color, 0.95 + 0.05 * valueAt(grain, u, v)), 1]),
      orm: ormMap(size, (u, v) => [1, 0.38 + 0.12 * noise.fbm(u, v, { freq: 6 }), 0]),
      normal: normalMap(grain, 0.004),
    };
  },
  setup: (m) => seeThrough(m, 0.55),
};

/**
 * A cut gem: each Voronoi cell becomes a flat facet with its own tilt,
 * so refraction and reflection break up into sparkles.
 */
export const tintedCrystal: PbrPreset = {
  kind: "pbr",
  family: "glass",
  description: "Tinted crystal: faceted and refractive, with coloured dispersion.",
  color: [0.62, 0.35, 0.85],
  maps: ({ noise, size }) => ({
    orm: ormMap(size, () => [1, 0.02, 0]),
    normal: paint(size, (u, v) => {
      const { id } = noise.worley(u, v, 5);
      const angle = id * TAU;
      const tilt = 0.15 + 0.35 * ((id * 7.31) % 1);
      const s = Math.sin(tilt);
      return [Math.cos(angle) * s * 0.5 + 0.5, Math.sin(angle) * s * 0.5 + 0.5, Math.cos(tilt) * 0.5 + 0.5, 1];
    }),
  }),
  setup: (m, _t, { color }) => {
    m.albedoColor = new Color3(...color);
    refractive(m, color, 1.6);
    m.subSurface.isDispersionEnabled = true;
    m.subSurface.dispersion = 1;
  },
};

/**
 * Thin-film interference colours for a film thickness t (0–1, any scale):
 * the cosine rainbow palette, softened towards white.
 */
export function filmColor(t: number): Rgb {
  const c = (phase: number) => 0.5 + 0.5 * Math.cos(TAU * (t * 3 + phase));
  return [0.4 + 0.6 * c(0), 0.4 + 0.6 * c(0.33), 0.4 + 0.6 * c(0.67)];
}

/**
 * A thin soap film: nearly invisible, with swirling rainbow interference.
 * The swirl is baked into a reflective film's colour (Babylon's iridescence is
 * also on, but alone it barely shows against a pale sky), and it drifts.
 */
export const soapBubble: PbrPreset = {
  kind: "pbr",
  family: "glass",
  description: "Soap bubble: a thin film with drifting rainbow interference.",
  color: [1, 1, 1],
  maps: ({ noise, color, size }) => {
    const film = sampleHeight(size, (u, v) => 0.5 + 0.5 * noise.fbm(u, v, { freq: 2, octaves: 3 }));
    return {
      albedo: paint(size, (u, v) => {
        const c = filmColor(valueAt(film, u, v));
        return [c[0] * color[0], c[1] * color[1], c[2] * color[2], 1];
      }),
      orm: ormMap(size, () => [1, 0.04, 1]),
      thickness: paint(size, (u, v) => {
        const t = valueAt(film, u, v);
        return [t, t, t, 1];
      }),
    };
  },
  setup: (m, textures) => {
    seeThrough(m, 0.3);
    m.iridescence.isEnabled = true;
    m.iridescence.intensity = 1;
    m.iridescence.indexOfRefraction = 1.33;
    m.iridescence.minimumThickness = 150;
    m.iridescence.maximumThickness = 700;
    m.iridescence.thicknessTexture = textures.thickness ?? null;
  },
  motion: { scroll: { maps: ["albedo", "orm", "thickness"], velocity: [0.02, 0.035] } },
};
