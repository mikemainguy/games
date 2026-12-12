import {
  Color3,
  DirectionalLight,
  GlowLayer,
  HemisphericLight,
  type Material,
  type Mesh,
  MeshBuilder,
  PBRMaterial,
  type Scene,
  Vector3,
} from "@babylonjs/core";
import { createSkyEnvironment, makeMaterial, type PresetName } from "@g/materials";
import { layout, type Slot } from "./layout";

/** Matches the sky's default sun, so highlights and the light agree. */
const SUN = new Vector3(-0.5, 0.75, -0.45);

export interface Gallery {
  slots: Slot[];
  /** (Re)generates one preset's material with `seed` and puts it on its meshes. */
  build(name: PresetName, seed: number): Material;
  /** Where to point the camera to look at a preset. */
  focusOf(name: PresetName): Vector3;
}

export interface GalleryOptions {
  /** Generated texture size in pixels. Default 256; tests use a tiny size to stay fast on CI. */
  size?: number;
}

/** The stage (sky, lights, glow, floor) and a sphere plus a box (a torus for neon) per preset. */
export function createGallery(scene: Scene, { size = 256 }: GalleryOptions = {}): Gallery {
  const env = createSkyEnvironment(scene);
  scene.createDefaultSkybox(env, true, 400, 0.25);
  new HemisphericLight("fill", new Vector3(0, 1, 0), scene).intensity = 0.3;
  new DirectionalLight("sun", SUN.negate(), scene).intensity = 1.5;
  const glow = new GlowLayer("glow", scene);
  glow.intensity = 0.7;

  const floor = MeshBuilder.CreateGround("floor", { width: 40, height: 40 }, scene);
  const floorMat = new PBRMaterial("floor", scene);
  floorMat.albedoColor = new Color3(0.18, 0.19, 0.21);
  floorMat.metallic = 0;
  floorMat.roughness = 0.85;
  floor.material = floorMat;

  const slots = layout();
  const meshes = new Map<PresetName, Mesh[]>();
  for (const slot of slots) {
    const main =
      slot.name === "neonTube"
        ? MeshBuilder.CreateTorus(`${slot.name}.torus`, { diameter: 1.4, thickness: 0.25, tessellation: 48 }, scene)
        : MeshBuilder.CreateSphere(`${slot.name}.sphere`, { diameter: 1.6, segments: 48 }, scene);
    main.position.set(slot.x - 0.9, slot.name === "neonTube" ? 0.9 : 0.8, slot.z);
    if (slot.name === "neonTube") main.rotation.x = Math.PI / 2;
    const box = MeshBuilder.CreateBox(`${slot.name}.box`, { size: 1.2 }, scene);
    box.position.set(slot.x + 0.9, 0.6, slot.z);
    box.rotation.y = Math.PI / 6;
    meshes.set(slot.name, [main, box]);
  }

  const build = (name: PresetName, seed: number): Material => {
    const targets = meshes.get(name)!;
    const old = targets[0]!.material;
    const material = makeMaterial(scene, name, { seed, size });
    for (const mesh of targets) mesh.material = material;
    old?.dispose();
    return material;
  };

  const focusOf = (name: PresetName): Vector3 => {
    const slot = slots.find((s) => s.name === name)!;
    return new Vector3(slot.x, 0.8, slot.z);
  };

  return { slots, build, focusOf };
}
