import { AssetContainer, MeshBuilder, PBRMaterial, type Scene, TransformNode } from "@babylonjs/core";

/**
 * Like a loaded vehicle GLB: a mirrored glTF root over a body (one mesh per material, 5 m long), a wheel node on
 * its axle at (1, 0.4, 1.5) and, if asked, a collision shell "collider" (a box, 6 m long, so it can't set the fit).
 */
export function fakeVehicle(scene: Scene, materials = ["palette", "paint"], collider = false) {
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
  const wheel = new TransformNode("wheel 0", scene); // a wheel node, like the loader's for a multi-material wheel
  wheel.parent = root;
  wheel.position.set(1, 0.4, 1.5);
  const tyre = MeshBuilder.CreateCylinder("wheel 0_primitive0", { diameter: 0.8, height: 0.3 }, scene);
  tyre.rotation.z = Math.PI / 2;
  tyre.material = new PBRMaterial("palette", scene);
  tyre.parent = wheel;
  container.transformNodes.push(wheel);
  container.meshes.push(tyre);
  if (collider) {
    const shell = MeshBuilder.CreateBox("collider", { width: 2, height: 1.5, depth: 6 }, scene);
    shell.position.y = 0.75;
    shell.parent = root;
    container.meshes.push(shell);
  }
  container.removeAllFromScene();
  return container;
}
