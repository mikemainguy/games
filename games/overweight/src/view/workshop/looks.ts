import { Color3, type Material, PBRMaterial, type Scene } from "@babylonjs/core";
import { type PresetName, type SkyOptions, createSkyEnvironment, makeMaterial } from "@g/materials";
import type { Painter } from "../dress";
import { COLOURS } from "../palette";

/**
 * The workshop at night, as the brass and glass see it: a warm, lamplit room, darker overhead. Lighting only; it's
 * never shown.
 */
export const INTERIOR: SkyOptions = {
  zenith: [0.5, 0.36, 0.26],
  horizon: [0.95, 0.7, 0.42],
  ground: [0.6, 0.42, 0.26],
  sun: [-0.4, 0.6, -0.7],
  sunColor: [1, 0.82, 0.55],
  seed: 7,
};

interface Made {
  preset: PresetName;
  tint?: string;
  seed?: number;
  /** Texture repeats across the mesh's UVs (workshop/uv.ts sets UVs in metres for terrain). */
  scale?: number;
  roughness?: number;
  /** The biggest texture it needs: small things are fine at 128 px. */
  big?: boolean;
}
interface Flat {
  hex: string;
  roughness?: number;
  metallic?: number;
  /** It glows (signs, flames, the night outside a window), and ignores the lights. */
  glow?: boolean;
  alpha?: number;
}

/** Every part's look, by the names dress.ts and the workshop's own pieces paint with. */
export const LOOKS: Record<string, Made | Flat> = {
  floor: { preset: "planks", tint: "#a06a3c", big: true },
  wall: { preset: "wallpaper", tint: "#8e2a2c", scale: 1, big: true },
  wainscot: { preset: "planks", tint: "#5e3822", seed: 4, big: true },
  ledge: { preset: "planks", tint: "#7a4c2c", seed: 2, big: true },
  wood: { preset: "bark" },
  crate: { preset: "planks", tint: "#c8935a", seed: 3 },
  "crate frame": { preset: "woodGrain", tint: "#6b4426", seed: 5, roughness: 1.1 },
  wicker: { preset: "planks", tint: "#b8864a", seed: 6 },
  door: { preset: "planks", tint: "#2f6a46", seed: 8, roughness: 0.8 },
  sack: { preset: "burlap" },
  brick: { preset: "brick", big: true },
  // Satin, not a mirror: the camera looks down on the beams, so a mirror would show only the floor.
  brass: { preset: "polishedGold", tint: "#e8b450", roughness: 4 },
  ice: { preset: "ice" },
  // The vat (dress.ts paints it "cocoa") is a copper boiler; only its surface is the cocoa.
  cocoa: { preset: "hammeredCopper", tint: "#c07850", roughness: 1.6 },
  "cocoa surface": { hex: "#4a2412", roughness: 0.2 }, // opaque and glossy: see-through water reads as milky tan
  iron: { hex: "#2a2624", roughness: 0.55, metallic: 0.9 },
  needle: { hex: "#2a2624", roughness: 0.55, metallic: 0.9 },
  "clock hand": { hex: "#2a2624", roughness: 0.55, metallic: 0.9 },
  "clock face": { hex: "#f2e8d0", roughness: 0.6 },
  "clock late": { hex: "#d0303a", glow: true },
  "clock house": { preset: "woodGrain", tint: "#5a3420", seed: 9 },
  snow: { hex: "#f4f6fa", roughness: 0.9 },
  ribbon: { hex: "#f0d070", roughness: 0.35, metallic: 0.3 },
  "ribbon red": { hex: "#c8202e", roughness: 0.4 },
  twine: { hex: "#8a6a44", roughness: 0.95 },
  cream: { hex: "#efe3c6", roughness: 0.7 },
  leaf: { hex: "#3d6b3a", roughness: 0.8 }, // the carved leaves on the cuckoo clock (props.glb)
  felt: { hex: "#2c3a2c", roughness: 1 },
  match: { hex: "#d03028", roughness: 0.7 },
  "exit sign": { hex: "#3fe06a", glow: true },
  "green band": { hex: "#3fe06a", glow: true },
  flame: { hex: "#ff8a2a", glow: true },
  "flame core": { hex: "#ffd36a", glow: true },
  night: { hex: "#1a2a55", glow: true },
  "lamp glass": { hex: "#ffc870", glow: true },
};

/** Presents: five wrapping papers, each tint printed by its own seed (stripes, dots or stars). */
for (let i = 0; i < 5; i++) LOOKS[`wrap ${i}`] = { preset: "wrappingPaper", tint: COLOURS.wraps[i]!.toHexString(), seed: i + 11 };

export interface WorkshopLooksOptions {
  /** The biggest texture (px); tests pass a tiny one to stay fast. Default 256. */
  textureSize?: number;
  /** Light the PBR materials with a warm interior environment. Default true. */
  environment?: boolean;
}

/**
 * The workshop's painter: textured PBR from `@g/materials` for wood, paper, cloth, brick and brass, and plain PBR
 * colour for the rest, each made the first time it's asked for and kept. An unknown name gets the colour it asks for.
 */
export function createWorkshopLooks(scene: Scene, { textureSize = 256, environment = true }: WorkshopLooksOptions = {}): Painter {
  if (environment) {
    createSkyEnvironment(scene, INTERIOR);
    scene.environmentIntensity = 0.8;
  }
  const made = new Map<string, Material>();
  const build = (name: string, colour: Color3, alpha = 1): Material => {
    const look = LOOKS[name];
    if (look && "preset" in look) {
      const size = look.big ? textureSize : Math.min(textureSize, 128);
      return makeMaterial(scene, look.preset, { name: `workshop ${name}`, tint: look.tint, seed: look.seed, scale: look.scale, roughness: look.roughness, size });
    }
    const m = new PBRMaterial(`workshop ${name}`, scene);
    const flat = look as Flat | undefined;
    const c = flat ? Color3.FromHexString(flat.hex) : colour;
    if (flat?.glow) {
      m.emissiveColor = c.toLinearSpace();
      m.albedoColor = Color3.Black();
      m.unlit = true;
    } else {
      m.albedoColor = c.toLinearSpace();
    }
    m.metallic = flat?.metallic ?? 0;
    m.roughness = flat?.roughness ?? 0.85;
    m.alpha = flat?.alpha ?? alpha;
    return m;
  };
  return (name, colour, alpha) => {
    let m = made.get(name);
    if (!m || m.getScene() !== scene) {
      m = build(name, colour, alpha);
      made.set(name, m);
    }
    return m;
  };
}
