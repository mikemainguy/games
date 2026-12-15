// Browser-only loading of the GLB models; what they do lives in tested modules.
import type { Scene } from "@babylonjs/core";
import { createAssets, tryLoadMesh } from "@g/assets";
import manifest from "../../assets.manifest.json";
import { LEVEL } from "../levels";
import { ITEM_SHAPES } from "../levels/itemShapes";
import type { Models } from "./view";

/** The game's models and sounds, from R2 by content hash (games/hen-about-town/assets.manifest.json). */
export const assets = createAssets(manifest);

/**
 * Mabel, the day's kinds of neighbour, building and tree (only those its level has: each file is big), and the traffic,
 * from the user's files (media/chicken/) and scripts/trees.mjs; any that's missing is drawn from shapes.
 */
export async function loadModels(scene: Scene): Promise<Models> {
  const kinds = [...new Set(LEVEL.characters.map((c) => c.kind))];
  const names = ["hen.glb", "car-1.glb", "car-2.glb", "truck.glb", "tractor.glb", ...kinds.map((k) => `${k}.glb`)];
  const built = [...new Set(LEVEL.buildings.map((b) => b.kind))];
  const grown = [...new Set((LEVEL.trees ?? []).map((t) => t.kind))];
  const things = [...new Set(LEVEL.items.map((i) => i.kind))].filter((k) => ITEM_SHAPES[k]);
  const files = [...names, ...built.map((k) => `building-${k}.glb`), ...grown.map((k) => `tree-${k}.glb`), ...things.map((k) => `${k}.glb`)];
  const [hen, car1, car2, truck, tractor, ...rest] = await Promise.all(files.map((name) => tryLoadMesh(scene, assets, name)));
  const animals = rest.slice(0, kinds.length);
  const buildings = Object.fromEntries(built.map((k, i) => [k, rest[kinds.length + i]]));
  const trees = Object.fromEntries(grown.map((k, i) => [k, rest[kinds.length + built.length + i]]));
  const items = Object.fromEntries(things.map((k, i) => [k, rest[kinds.length + built.length + grown.length + i]]));
  return { hen, animals: Object.fromEntries(kinds.map((k, i) => [k, animals[i]])), vehicles: { car1, car2, truck, tractor }, buildings, trees, items };
}
