import { type AssetContainer, Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import type { BuildingKind } from "../levels/buildingKinds";
import type { Box } from "../sim/layout";
import type { Looks } from "./looks";

/** The western pack's GLBs (assets/building-<kind>.glb), the day's kinds only. */
export type BuildingFiles = Partial<Record<BuildingKind, AssetContainer>>;

/**
 * A level's building (dec-370mdqg): a copy of its model at its footprint's middle, turned its way, over the sim's
 * hull (which stays hidden). Without its file (tests, or a failed load), a plain block the size of it.
 */
export function placeBuilding(scene: Scene, box: Box, file: AssetContainer | undefined, looks: Looks, parent: TransformNode): TransformNode | Mesh {
  const [cx, cz] = [(box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2];
  if (!file) {
    const block = MeshBuilder.CreateBox(`${box.name} block`, { width: box.x1 - box.x0, height: box.y1, depth: box.z1 - box.z0 }, scene);
    block.position.set(cx, box.y1 / 2, cz);
    block.material = looks.paint("building", "#b59a76");
    block.parent = parent;
    return block;
  }
  const root = new TransformNode(box.name, scene);
  root.parent = parent;
  root.position.set(cx, 0, cz);
  root.rotation.y = box.model!.yaw;
  const copy = file.instantiateModelsToScene((name) => `${box.name} ${name}`, false, { doNotInstantiate: true });
  for (const node of copy.rootNodes) node.parent = root;
  for (const mesh of root.getChildMeshes()) {
    mesh.receiveShadows = true;
    mesh.isPickable = true; // the camera comes in front of it (cameraSight.ts)
  }
  return root;
}
