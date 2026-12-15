// Browser-only loading of the GLB models; what they do lives in tested modules.
import type { Scene } from "@babylonjs/core";
import { createAssets, tryLoadMesh } from "@g/assets";
import manifest from "../../assets.manifest.json";
import { LEVEL } from "../levels";
import type { Models } from "./view";

/** The game's models and sounds, from R2 by content hash (games/hen-about-town/assets.manifest.json). */
export const assets = createAssets(manifest);

/**
 * Mabel, the day's kinds of neighbour (only those its cast has: each file is megabytes), and the traffic, from the
 * user's files (media/chicken/); any that's missing is drawn from shapes.
 */
export async function loadModels(scene: Scene): Promise<Models> {
  const kinds = [...new Set(LEVEL.characters.map((c) => c.kind))];
  const names = ["hen.glb", "car-1.glb", "car-2.glb", "truck.glb", "tractor.glb", ...kinds.map((k) => `${k}.glb`)];
  const [hen, car1, car2, truck, tractor, ...animals] = await Promise.all(names.map((name) => tryLoadMesh(scene, assets, name)));
  return { hen, animals: Object.fromEntries(kinds.map((k, i) => [k, animals[i]])), vehicles: { car1, car2, truck, tractor } };
}
