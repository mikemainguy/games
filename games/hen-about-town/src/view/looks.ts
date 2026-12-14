import { Color3, type Material, PBRMaterial, type Scene, StandardMaterial } from "@babylonjs/core";
import { type SkyOptions, createSkyEnvironment, makeMaterial, showSkybox } from "@g/materials";

/** A fresh summer morning over Puddleford: what the town reflects, and the backdrop. */
export const SKY: SkyOptions = {
  zenith: [0.32, 0.55, 0.88],
  horizon: [0.9, 0.92, 0.92],
  ground: [0.42, 0.5, 0.34],
  sun: [0.45, 0.75, -0.5],
  sunColor: [1, 0.95, 0.82],
  wisps: { color: [1, 1, 1], cover: 0.4 },
  seed: 21,
};
/** The haze the roads run into, past the neighbourhood: the horizon's colour. */
export const FOG = new Color3(0.84, 0.88, 0.9);

/** Paint for cars, a little faded: a small town's. */
export const PAINTS = ["#b23a32", "#2f5d8c", "#d8d4c8", "#3d6b47", "#e0b13a", "#4a4a52"];
export const HOUSE_WALLS = ["#e8dcc4", "#a9c2d6", "#d9b8a0", "#c9d3b0", "#efe6d2", "#c4a6a0"];

export interface Looks {
  grass: Material;
  asphalt: Material;
  concrete: Material;
  wood: Material;
  hedge: Material;
  roof: Material;
  water: Material;
  bark: Material;
  /** A matte PBR colour, shared per name and colour. */
  paint: (name: string, hex: string, roughness?: number) => PBRMaterial;
  /** A flat glowing colour: lamps, signs, markers. */
  glow: (name: string, hex: string) => StandardMaterial;
}

export interface LooksOptions {
  /** Texture size for every material and the sky; tests pass a tiny one to stay fast. */
  textureSize?: number;
}

/** The town's materials, built once, and the sky and haze. Stylized realistic (dec-9p1a1zy): matte PBR, a little texture. */
export function createLooks(scene: Scene, { textureSize }: LooksOptions = {}): Looks {
  const size = textureSize ?? 256;
  showSkybox(scene, createSkyEnvironment(scene, { ...SKY, size }), 1000);
  scene.fogMode = 2; // Scene.FOGMODE_EXP2
  scene.fogDensity = 0.0055;
  scene.fogColor = FOG;
  const paints = new Map<string, PBRMaterial>();
  const paint = (name: string, hex: string, roughness = 0.85) => {
    const key = `${name}:${hex}:${roughness}`;
    let m = paints.get(key);
    if (!m) {
      m = new PBRMaterial(name, scene);
      m.albedoColor = Color3.FromHexString(hex).toLinearSpace();
      m.metallic = 0;
      m.roughness = roughness;
      paints.set(key, m);
    }
    return m;
  };
  const glows = new Map<string, StandardMaterial>();
  const glow = (name: string, hex: string) => {
    let m = glows.get(`${name}:${hex}`);
    if (!m) {
      m = new StandardMaterial(name, scene);
      m.emissiveColor = Color3.FromHexString(hex);
      m.diffuseColor = Color3.Black();
      m.disableLighting = true;
      glows.set(`${name}:${hex}`, m);
    }
    return m;
  };
  return {
    grass: makeMaterial(scene, "moss", { name: "grass", scale: 40, size, tint: "#6f8f3a", roughness: 1.2 }),
    asphalt: paint("asphalt", "#3b3d40", 0.95),
    concrete: paint("concrete", "#b5b2aa", 0.95),
    wood: makeMaterial(scene, "woodGrain", { name: "wood", scale: 2, size: Math.min(size, 128), tint: "#e9e3d6" }),
    hedge: makeMaterial(scene, "moss", { name: "hedge", scale: 3, size: Math.min(size, 128), tint: "#3f6b2a" }),
    roof: paint("roof", "#5b4b48", 0.9),
    water: makeMaterial(scene, "water", { name: "water", size: Math.min(size, 128), tint: "#5e8fa0" }),
    bark: makeMaterial(scene, "bark", { name: "bark", size: Math.min(size, 128) }),
    paint,
    glow,
  };
}
