import { Color3, type Material, PBRMaterial, type Scene } from "@babylonjs/core";
import { createRng } from "@g/core";
import { everyFrame } from "./animate";
import type { MapSet, PbrPreset, TextureSet } from "./preset";
import { type Rgb, mix } from "./maps";
import { createNoise } from "./noise";
import { PRESETS, type PresetName } from "./presets";
import { toTexture } from "./textures";

export interface MaterialOptions {
  /** Base colour, replacing the preset's: a Color3 or "#rrggbb". For neon and circuitry it is the glow. */
  tint?: Color3 | string;
  /** Multiplies the preset's roughness: below 1 is shinier, above 1 is duller. Default 1. */
  roughness?: number;
  /** Texture repeats across the mesh's UVs. Default 1. */
  scale?: number;
  /** Noise seed: each seed gives a different, repeatable variant. Default 1. */
  seed?: number;
  /** Generated texture size in pixels (a power of two). Default 256. */
  size?: number;
  /** Run the preset's motion (scrolling ripples, pulsing glow). Default true. */
  animate?: boolean;
  /** Material name. Default "materials.<preset>". */
  name?: string;
}

const SRGB_MAPS = new Set<keyof MapSet>(["albedo", "emissive"]);

const toRgb = (tint: Color3 | string): Rgb => {
  const c = typeof tint === "string" ? Color3.FromHexString(tint) : tint;
  return [c.r, c.g, c.b];
};

/**
 * Makes a material from a named preset. The result is a standard Babylon
 * material (a PBRMaterial, or a CellMaterial/GradientMaterial for the toon
 * presets): change it with Babylon's own API. Textures are generated on the
 * CPU now, from seeded noise, so the same options always look the same.
 *
 * Metal and glass reflect the scene's environment: call createSkyEnvironment(scene) first.
 */
export function makeMaterial(scene: Scene, preset: PresetName, options: MaterialOptions = {}): Material {
  const def = PRESETS[preset];
  if (!def) throw new RangeError(`Unknown material preset "${String(preset)}"`);
  const { roughness = 1, scale = 1, seed = 1, size = 256, animate = true, name = `materials.${preset}` } = options;
  const rng = createRng(seed);
  const ctx = { noise: createNoise(seed), rng, color: options.tint ? toRgb(options.tint) : def.color, size };
  if (def.kind === "custom") return def.build(scene, name, { ...ctx, roughness, scale });
  return buildPbr(scene, name, def, ctx, { roughness, scale, animate });
}

function buildPbr(
  scene: Scene,
  name: string,
  def: PbrPreset,
  ctx: Parameters<PbrPreset["maps"]>[0],
  { roughness, scale, animate }: { roughness: number; scale: number; animate: boolean },
): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  const maps = def.maps(ctx);
  const textures: TextureSet = {};
  for (const key of Object.keys(maps) as (keyof MapSet)[]) {
    textures[key] = toTexture(scene, `${name}.${key}`, maps[key]!, { gamma: SRGB_MAPS.has(key), scale });
  }
  m.albedoColor = Color3.White();
  if (textures.albedo) m.albedoTexture = textures.albedo;
  m.metallic = 0;
  m.roughness = 0.5;
  if (textures.orm) {
    m.metallicTexture = textures.orm;
    m.useAmbientOcclusionFromMetallicTextureRed = true;
    // Babylon defaults to roughness from alpha, which would read our opaque alpha as fully rough.
    m.useRoughnessFromMetallicTextureAlpha = false;
    m.useRoughnessFromMetallicTextureGreen = true;
    m.useMetallnessFromMetallicTextureBlue = true;
    m.metallic = 1;
    m.roughness = 1;
  }
  if (textures.normal) m.bumpTexture = textures.normal;
  if (textures.emissive) m.emissiveTexture = textures.emissive;
  def.setup?.(m, textures, ctx);
  m.roughness = (m.roughness ?? 1) * roughness;
  // Textures belong to this material alone.
  m.onDisposeObservable.addOnce(() => Object.values(textures).forEach((t) => t.dispose()));
  if (animate && def.motion) animateMaterial(scene, m, textures, def.motion);
  return m;
}

function animateMaterial(scene: Scene, m: PBRMaterial, textures: TextureSet, motion: NonNullable<PbrPreset["motion"]>): void {
  const { scroll, pulse } = motion;
  everyFrame(scene, m, (t) => {
    if (scroll) {
      for (const key of scroll.maps) {
        const tex = textures[key];
        if (!tex) continue;
        tex.uOffset = (scroll.velocity[0] * t) % 1;
        tex.vOffset = (scroll.velocity[1] * t) % 1;
      }
    }
    if (pulse) m.emissiveIntensity = mix(pulse.min, pulse.max, 0.5 + 0.5 * Math.sin(t * pulse.hz * Math.PI * 2));
  });
}
