import { AssetContainer, MeshBuilder, PBRMaterial, type Scene, TransformNode } from "@babylonjs/core";

/** Like a loaded vehicle GLB: a mirrored glTF root over one mesh per material, 5 m long. */
export function fakeVehicle(scene: Scene, materials = ["palette", "paint"]) {
  const root = new TransformNode("__root__", scene);
  root.scaling.z = -1;
  const container = new AssetContainer(scene);
  container.transformNodes.push(root);
  materials.forEach((name, i) => {
    const part = MeshBuilder.CreateBox(`part ${i}`, { width: 2, height: 1, depth: 5 }, scene);
    part.position.y = 0.5 + i;
    part.material = new PBRMaterial(name, scene);
    part.parent = root;
    container.meshes.push(part);
    container.materials.push(part.material);
  });
  container.removeAllFromScene();
  return container;
}
