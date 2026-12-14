// Browser-only loading of the GLB models; what they do lives in tested modules.
import type { Scene } from "@babylonjs/core";
import { createAssets, tryLoadMesh } from "@g/assets";
import manifest from "../../assets.manifest.json";
import type { Models } from "./view";

/** The game's models, from R2 by content hash (games/hen-about-town/assets.manifest.json). */
const assets = createAssets(manifest);

/** Mabel, Barnaby and Gertrude, from the user's animal files (media/chicken/); any that's missing is drawn from shapes. */
export async function loadModels(scene: Scene): Promise<Models> {
  const [hen, barnaby, gertrude] = await Promise.all(["hen.glb", "rooster.glb", "goose.glb"].map((name) => tryLoadMesh(scene, assets, name)));
  return { hen, barnaby, gertrude };
}
