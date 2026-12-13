// Browser-only loading of the GLB models behind URL switches; the models' behaviour lives in tested modules.
import { type AssetContainer, LoadAssetContainerAsync, type Scene } from "@babylonjs/core";
import { glbMonkeys } from "./glbMonkey";
import type { MonkeyFactory } from "./monkeyModel";

// `?monkeys=glb` draws the troop from a rigged GLB instead of primitives (iss-6pxe6hg). The stand-in file is
// licensed for use, not redistribution, so it isn't in git: copy it to public/models/ (see CLAUDE.md).
// Without the file, the primitive macaques stay. Punch uses models/punch-baby.glb when it's there,
// with shell fur (`?fur=off` to compare without).
export const loadMonkeys = async (scene: Scene, search: string): Promise<MonkeyFactory | undefined> => {
  if (new URLSearchParams(search).get("monkeys") !== "glb") return undefined;
  try {
    await import("@babylonjs/loaders/glTF");
    const load = (file: string) => LoadAssetContainerAsync(`${import.meta.env.BASE_URL}models/${file}`, scene);
    const [troop, baby] = await Promise.all([load("stand-in-monkey.glb"), load("punch-baby.glb").catch(() => undefined)]);
    return glbMonkeys(troop, { baby, babyFur: new URLSearchParams(search).get("fur") === "off" ? undefined : {} });
  } catch (e) {
    console.warn("[punch] ?monkeys=glb: no stand-in model, drawing the primitive macaques", e);
    return undefined;
  }
};
// With `?enclosure=2`, Monkey Mountain's sculpted rock and lamps from models/monkey-mountain.glb (iss-jzygpb2): binary
// assets belong in R2 (dec-d1w07s3, not built yet), so it's local only for now. Without it, the sim's plain pieces show.
export const loadMountain = async (scene: Scene): Promise<AssetContainer | undefined> => {
  try {
    await import("@babylonjs/loaders/glTF");
    return await LoadAssetContainerAsync(`${import.meta.env.BASE_URL}models/monkey-mountain.glb`, scene);
  } catch (e) {
    console.warn("[punch] ?enclosure=2: no models/monkey-mountain.glb, drawing the plain pieces", e);
    return undefined;
  }
};
// Oran-Mama's model, models/plush.glb, modelled in Blender (media/oran_mama.blend): local only until R2 (dec-d1w07s3).
// Without it, her soft shapes are drawn over the same ragdoll.
export const loadPlush = async (scene: Scene): Promise<AssetContainer | undefined> => {
  try {
    await import("@babylonjs/loaders/glTF");
    return await LoadAssetContainerAsync(`${import.meta.env.BASE_URL}models/plush.glb`, scene);
  } catch {
    return undefined;
  }
};
