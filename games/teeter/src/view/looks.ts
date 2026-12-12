import { Color3, type Material, type Scene } from "@babylonjs/core";
import { type SkyOptions, createSkyEnvironment, makeMaterial, type PresetName, showSkybox } from "@g/materials";
import { SHAPE_NAMES, type ShapeName } from "../sim/bag";

/** Each shape keeps its own colour (players learn them), now as a tint on a procedural material. */
export const SHAPE_COLORS: Record<ShapeName, Color3> = {
  cube: new Color3(0.95, 0.45, 0.25),
  plank: new Color3(0.95, 0.78, 0.3),
  slab: new Color3(0.35, 0.7, 0.95),
  ell: new Color3(0.55, 0.85, 0.4),
  wedge: new Color3(0.8, 0.45, 0.9),
};

/**
 * Which @g/materials preset each shape wears. No glass, ice or water: those
 * would suggest slippery or fragile blocks, and every block behaves the same.
 */
export const SHAPE_PRESETS: Record<ShapeName, PresetName> = {
  cube: "hammeredCopper",
  plank: "woodGrain",
  slab: "glazedTile",
  ell: "marble",
  wedge: "tintedCrystal",
};

/**
 * A golden afternoon over a sea of cloud (iss-7ac2kge): the tower stands high above it, and lost
 * blocks fall into it. The camera looks down, so the cloud sea is most of what shows. It's also
 * what block sides reflect: bright, warm cloud keeps the copper cube orange and the crystal wedge
 * purple, not near-black. The sun matches the view's directional light.
 */
export const SKY: SkyOptions = {
  zenith: [0.2, 0.4, 0.78],
  horizon: [0.98, 0.86, 0.7],
  ground: [0.62, 0.56, 0.5],
  sun: [0.4, 1, -0.6],
  sunColor: [1, 0.9, 0.72],
  cloudSea: { color: [1, 0.96, 0.9], shadow: [0.62, 0.62, 0.74], gap: [0.32, 0.44, 0.62], cover: 0.65 },
  wisps: { color: [1, 0.97, 0.93], cover: 0.3 },
  seed: 7,
};

/** Shown on screen, so it needs more pixels than a sky that's only reflected. */
const SKY_SIZE = 256;

/** Blocks are about a unit across, so 128 px textures are plenty and generate four times faster. */
const BLOCK_TEXTURE_SIZE = 128;

export interface LooksOptions {
  /** Texture size for every material and the sky, overriding the defaults. Tests pass a tiny one to stay fast on CI. */
  textureSize?: number;
}

export interface Looks {
  shapes: Record<ShapeName, Material>;
  platform: Material;
  stone: Material;
}

/**
 * The game's materials: the sky (shown as the backdrop, and reflected), one material per shape,
 * brushed steel for the platform and dark marble for the pedestal and pivot.
 * Built once; the hanging block reuses its shape's material, faded with
 * mesh.visibility.
 */
export function createLooks(scene: Scene, { textureSize }: LooksOptions = {}): Looks {
  const blockSize = textureSize ?? BLOCK_TEXTURE_SIZE;
  showSkybox(scene, createSkyEnvironment(scene, { ...SKY, size: textureSize ?? SKY_SIZE }));
  const shapes = Object.fromEntries(
    SHAPE_NAMES.map((name) => [
      name,
      makeMaterial(scene, SHAPE_PRESETS[name], { name, tint: SHAPE_COLORS[name], size: blockSize }),
    ]),
  ) as Record<ShapeName, Material>;
  return {
    shapes,
    platform: makeMaterial(scene, "brushedSteel", { name: "platform", scale: 2, size: textureSize ?? 256 }),
    stone: makeMaterial(scene, "marble", { name: "pedestal", tint: "#4a5060", size: blockSize }),
  };
}
