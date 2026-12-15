import { type AssetContainer, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import type { Tree } from "../levels";
import { type TreeKind, treeShape, trunkHeight } from "../levels/treeKinds";
import type { Looks } from "./looks";

/** The trees' GLBs (assets/tree-<kind>.glb, scripts/trees.mjs), the day's kinds only. */
export type TreeFiles = Partial<Record<TreeKind, AssetContainer>>;

export interface Trees {
  dispose(): void;
}

/** A tree's turn when the level doesn't give one: the golden angle on from the last, so no two look alike. */
export const defaultTurn = (i: number) => (i * 137.5) % 360;

/**
 * A level's trees: a copy of each kind's model (instances, sharing its meshes), turned and scaled, over the trunk the
 * sim gave a body. Without its file (tests, or a failed load), a trunk and a round crown its size.
 */
export function createTrees(scene: Scene, trees: readonly Tree[], files: TreeFiles, looks: Looks): Trees {
  const node = new TransformNode("trees", scene);
  let plain: { trunk: Mesh; crown: Mesh } | undefined;
  trees.forEach((t, i) => {
    const root = new TransformNode(`tree ${i + 1}`, scene);
    root.parent = node;
    root.position.set(t.at.x, 0, t.at.z);
    root.rotation.y = ((t.turn ?? defaultTurn(i)) * Math.PI) / 180;
    const file = files[t.kind];
    if (file) {
      root.scaling.setAll(t.scale ?? 1);
      const copy = file.instantiateModelsToScene((name) => `tree ${i + 1} ${name}`);
      for (const n of copy.rootNodes) n.parent = root;
      for (const mesh of root.getChildMeshes()) {
        mesh.receiveShadows = true;
        mesh.isPickable = true; // the camera comes in front of it (cameraSight.ts)
      }
      return;
    }
    plain ??= plainTree(scene, looks, node);
    const s = treeShape(t.kind, t.scale);
    const trunk = plain.trunk.createInstance(`tree ${i + 1} trunk`);
    const crown = plain.crown.createInstance(`tree ${i + 1} crown`);
    const bare = trunkHeight(s);
    trunk.scaling.set(Math.max(0.15, s.trunk) * 2, bare, Math.max(0.15, s.trunk) * 2);
    trunk.position.y = bare / 2;
    crown.scaling.set(s.crown * 2, s.h - s.clear, s.crown * 2);
    crown.position.y = (s.h + s.clear) / 2;
    for (const m of [trunk, crown]) {
      m.parent = root;
      m.isPickable = true;
    }
  });
  return {
    dispose: () => node.dispose(), // everything hangs off it
  };
}

/** A unit trunk and crown, hidden, for trees without their file to instance. */
function plainTree(scene: Scene, looks: Looks, parent: TransformNode) {
  const trunk = MeshBuilder.CreateCylinder("plain trunk", { diameterTop: 0.7, diameterBottom: 1, height: 1, tessellation: 8 }, scene);
  trunk.material = looks.bark;
  const crown = MeshBuilder.CreateSphere("plain crown", { diameter: 1, segments: 6 }, scene);
  crown.material = looks.paint("leaves", "#4c7a33", 0.95);
  for (const m of [trunk, crown]) {
    m.parent = parent;
    m.isVisible = false;
  }
  return { trunk, crown };
}
