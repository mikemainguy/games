import type { Material, PBRMaterial, Scene, Texture } from "@babylonjs/core";
import type { Rng } from "@g/core";
import type { PixelMap, Rgb } from "./maps";
import type { Noise } from "./noise";

export type Family = "metallic" | "glass" | "organic" | "emissive" | "stone" | "liquid" | "toon" | "textile";

/** What a preset's generators get: seeded noise, the base colour (tint or default) and map size. */
export interface MapContext {
  noise: Noise;
  /** Seeded random numbers, for per-tile or per-cell choices. */
  rng: Rng;
  color: Rgb;
  size: number;
}

/** Maps a PBR preset can generate. albedo/emissive are sRGB; the rest are linear data. */
export interface MapSet {
  albedo?: PixelMap;
  /** Occlusion (R), roughness (G), metalness (B). */
  orm?: PixelMap;
  normal?: PixelMap;
  emissive?: PixelMap;
  /** Iridescence film thickness (G). */
  thickness?: PixelMap;
}

export type MapName = keyof MapSet;
export type TextureSet = Partial<Record<MapName, Texture>>;

export interface Motion {
  /** Scroll these maps' UV offsets, in tiles per second. */
  scroll?: { maps: readonly MapName[]; velocity: readonly [u: number, v: number] };
  /** Pulse emissiveIntensity between min and max at hz cycles per second. */
  pulse?: { min: number; max: number; hz: number };
}

interface PresetBase {
  family: Family;
  /** One line for galleries and docs. */
  description: string;
  /** Base colour when no tint is given. */
  color: Rgb;
}

/** A PBRMaterial built from generated maps. */
export interface PbrPreset extends PresetBase {
  kind: "pbr";
  maps(ctx: MapContext): MapSet;
  /** Material settings beyond the maps: refraction, clear coat, sheen... */
  setup?(material: PBRMaterial, textures: TextureSet, ctx: MapContext): void;
  motion?: Motion;
}

/** Anything else, such as the toon materials from @babylonjs/materials. */
export interface CustomPreset extends PresetBase {
  kind: "custom";
  build(scene: Scene, name: string, ctx: MapContext & { roughness: number; scale: number }): Material;
}

export type Preset = PbrPreset | CustomPreset;
