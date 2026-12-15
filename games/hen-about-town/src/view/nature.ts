import { MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { BOUNDS } from "../sim/layout";
import type { Looks } from "./looks";

export interface Nature {
  dispose(): void;
}

/** Fields past the neighbourhood's edge, out to the haze. (The trees are the level's: trees.ts.) */
export function createNature(scene: Scene, looks: Looks): Nature {
  const node = new TransformNode("nature", scene);
  const field = MeshBuilder.CreateGround("fields", { width: 600, height: 600 }, scene);
  field.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, -0.02, (BOUNDS.z0 + BOUNDS.z1) / 2);
  field.material = looks.grass;
  field.receiveShadows = true;
  field.parent = node;
  return {
    dispose() {
      node.dispose();
    },
  };
}
