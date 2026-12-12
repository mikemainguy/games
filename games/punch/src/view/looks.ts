import { Color3, type Material, type Mesh, type Scene, StandardMaterial } from "@babylonjs/core";
import { type SkyOptions, createSkyEnvironment, makeMaterial, showSkybox } from "@g/materials";

/** A clear autumn afternoon over the hills: what the enclosure reflects, and the backdrop. */
export const DAY_SKY: SkyOptions = {
  zenith: [0.28, 0.5, 0.85],
  horizon: [0.95, 0.9, 0.8],
  ground: [0.45, 0.5, 0.36],
  sun: [0.5, 0.8, -0.4],
  sunColor: [1, 0.93, 0.78],
  wisps: { color: [1, 0.98, 0.95], cover: 0.35 },
  seed: 11,
};

/** Evening for the ending: deep blue overhead, a last glow at the horizon, the first stars. */
export const DUSK_SKY: SkyOptions = {
  zenith: [0.05, 0.06, 0.2],
  horizon: [0.95, 0.55, 0.42],
  ground: [0.12, 0.1, 0.16],
  sun: [-0.6, 0.02, 0.5],
  sunColor: [0.9, 0.4, 0.25],
  stars: 0.8,
  seed: 12,
};

/** Japanese macaques: thick grey-brown fur and pink-red faces. Punch was a baby, so lighter and fluffier. */
export const COLORS = {
  adultFur: ["#7a6a5a", "#6e6052", "#857563", "#76685c", "#6b5e50", "#8a7a66"],
  babyFur: "#a08a72",
  face: "#d97a78",
  babyFace: "#e9a3a0",
  eye: "#1d1612",
  plush: "#d9772b",
  plushFace: "#efc08a",
  lantern: "#ff9a3c",
  heart: "#ff6f91",
} as const;

export interface Looks {
  ground: Material;
  rock: Material;
  wall: Material;
  fur: (hex: string) => StandardMaterial;
  flat: (name: string, hex: string, glow?: number) => StandardMaterial;
  daySky: Mesh;
  duskSky: Mesh;
}

export interface LooksOptions {
  /** Texture size for every material and the skies, overriding the defaults. Tests pass a tiny one to stay fast on CI. */
  textureSize?: number;
}

/** Matte, so the monkeys read as soft fur rather than plastic. Shared per colour. */
function flatMaterial(scene: Scene, cache: Map<string, StandardMaterial>, name: string, hex: string, glow = 0): StandardMaterial {
  const key = `${name}:${hex}:${glow}`;
  let m = cache.get(key);
  if (!m) {
    m = new StandardMaterial(name, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(glow);
    m.specularColor = new Color3(0.04, 0.04, 0.04);
    cache.set(key, m);
  }
  return m;
}

/**
 * The game's materials, built once: mossy ground, weathered stone for the rocks, a wooden wall,
 * flat colours for the monkeys, and two skies. The dusk sky sits behind the day sky until the ending fades the day out.
 */
export function createLooks(scene: Scene, { textureSize }: LooksOptions = {}): Looks {
  const sky = textureSize ?? 256;
  const day = createSkyEnvironment(scene, { ...DAY_SKY, size: sky });
  const daySky = showSkybox(scene, day, 1000);
  const duskSky = showSkybox(scene, createSkyEnvironment(scene, { ...DUSK_SKY, size: sky, apply: false }), 1100);
  duskSky.name = "dusk-sky";
  daySky.name = "day-sky";
  const cache = new Map<string, StandardMaterial>();
  const size = textureSize ?? 256;
  return {
    ground: makeMaterial(scene, "moss", { name: "ground", scale: 10, size, tint: "#5d7a2c" }),
    rock: makeMaterial(scene, "marble", { name: "rock", scale: 2, size, tint: "#7a7268", roughness: 2.5 }),
    wall: makeMaterial(scene, "woodGrain", { name: "wall", scale: 1, size: textureSize ?? 128, tint: "#8a5a34" }),
    fur: (hex) => flatMaterial(scene, cache, "fur", hex),
    flat: (name, hex, glow) => flatMaterial(scene, cache, name, hex, glow),
    daySky,
    duskSky,
  };
}
