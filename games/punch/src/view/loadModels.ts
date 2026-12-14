// Browser-only loading of the GLB models; the models' behaviour lives in tested modules.
import type { AssetContainer, Scene } from "@babylonjs/core";
import { createAssets, tryLoadMesh } from "@g/assets";
import manifest from "../../assets.manifest.json";
import { glbMonkeys } from "./glbMonkey";
import type { MonkeyFactory } from "./monkeyModel";

/** The game's models, from R2 by content hash (dec-d1w07s3, dec-z2j927f): games/punch/assets.manifest.json. */
export const assets = createAssets(manifest);

/**
 * The troop and Punch, from rigged GLBs (iss-6pxe6hg): the CGTrader monkey reshaped toward a macaque, and Punch's
 * baby model on the same rig, with shell fur. Without the troop's model, the primitive macaques; without his, he's
 * a copy of the troop's.
 */
export const loadMonkeys = async (scene: Scene): Promise<MonkeyFactory | undefined> => {
  const [troop, baby] = await Promise.all([tryLoadMesh(scene, assets, "macaque.glb"), tryLoadMesh(scene, assets, "punch-baby.glb")]);
  return troop && glbMonkeys(troop, { baby, babyFur: {} });
};

/** Monkey Mountain's sculpted rock, wall and lamps (iss-jzygpb2); without it, the sim's plain pieces show. */
export const loadMountain = (scene: Scene): Promise<AssetContainer | undefined> => tryLoadMesh(scene, assets, "monkey-mountain.glb");

/** Oran-Mama's model (media/oran_mama.blend); without it, her soft shapes are drawn over the same ragdoll. */
export const loadPlush = (scene: Scene): Promise<AssetContainer | undefined> => tryLoadMesh(scene, assets, "plush.glb");
