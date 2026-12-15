// Browser-only loading of the GLB models; what they do lives in tested modules.
import type { Scene } from "@babylonjs/core";
import { createAssets, tryLoadMesh } from "@g/assets";
import manifest from "../../assets.manifest.json";
import type { Models } from "./view";

/** The game's models and sounds, from R2 by content hash (games/hen-about-town/assets.manifest.json). */
export const assets = createAssets(manifest);

/** Mabel, the roosters and geese, and the traffic, from the user's files (media/chicken/); any that's missing is drawn from shapes. */
export async function loadModels(scene: Scene): Promise<Models> {
  const names = ["hen.glb", "rooster.glb", "goose.glb", "car-1.glb", "car-2.glb", "truck.glb", "tractor.glb"];
  const [hen, rooster, goose, car1, car2, truck, tractor] = await Promise.all(names.map((name) => tryLoadMesh(scene, assets, name)));
  return { hen, rooster, goose, vehicles: { car1, car2, truck, tractor } };
}
