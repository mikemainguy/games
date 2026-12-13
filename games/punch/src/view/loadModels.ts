// Browser-only loading of the GLB models; the models' behaviour lives in tested modules.
import { type AssetContainer, LoadAssetContainerAsync, type Scene } from "@babylonjs/core";
import { createAssets, tryLoadMesh } from "@g/assets";
import manifest from "../../assets.manifest.json";
import { glbMonkeys } from "./glbMonkey";
import type { MonkeyFactory } from "./monkeyModel";

/** The game's own models, from R2 by content hash (dec-d1w07s3, dec-z2j927f): games/punch/assets.manifest.json. */
const assets = createAssets(manifest);

// The troop and Punch are drawn from a rigged GLB when it's on this machine (iss-6pxe6hg). The stand-in file is
// licensed for use, not redistribution, so it's never in git or R2: copy it to public/models/ (see CLAUDE.md).
// Without it (as on the deployed site), the primitive macaques are drawn. Punch uses models/punch-baby.glb when
// it's there, with shell fur.
export const loadMonkeys = async (scene: Scene): Promise<MonkeyFactory | undefined> => {
  try {
    await import("@babylonjs/loaders/glTF");
    const load = (file: string) => LoadAssetContainerAsync(`${import.meta.env.BASE_URL}models/${file}`, scene);
    const [troop, baby] = await Promise.all([load("stand-in-monkey.glb"), load("punch-baby.glb").catch(() => undefined)]);
    return glbMonkeys(troop, { baby, babyFur: {} });
  } catch {
    return undefined; // no stand-in model here: the primitive macaques
  }
};

/** Monkey Mountain's sculpted rock, wall and lamps (iss-jzygpb2); without it, the sim's plain pieces show. */
export const loadMountain = (scene: Scene): Promise<AssetContainer | undefined> => tryLoadMesh(scene, assets, "monkey-mountain.glb");

/** Oran-Mama's model (media/oran_mama.blend); without it, her soft shapes are drawn over the same ragdoll. */
export const loadPlush = (scene: Scene): Promise<AssetContainer | undefined> => tryLoadMesh(scene, assets, "plush.glb");
