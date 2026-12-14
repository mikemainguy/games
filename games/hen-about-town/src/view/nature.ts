import { type InstancedMesh, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { BOUNDS } from "../sim/layout";
import type { Looks } from "./looks";

/** Where the trees stand: yards, the farm edge, along the far side of Elm Lane. Fixed, so the town's always the same. */
export const TREES: [number, number, number][] = [
  [-30, -15, 1.1], [-38, -30, 1.3], [-22, -36, 1], [12, -16, 1.2], [26, -28, 1.4], [44, -14, 1], [-50, -6, 1.1], [50, -34, 1.2],
  [-30, 14, 0.9], [-8, 9, 1], [31, 12, 1.1], [52, 12, 0.9], [-48, 26, 1.2], [12, 26, 1], [-8, 26, 0.9],
  [-34, 42, 1.2], [-8, 44, 1], [6, 56, 1.1], [42, 40, 1.3], [54, 54, 1], [-50, 52, 1.1],
];

export interface Nature {
  dispose(): void;
}

/** Fields past the neighbourhood's edge, out to the haze, and trees: a trunk and a few round crowns each. */
export function createNature(scene: Scene, looks: Looks): Nature {
  const node = new TransformNode("nature", scene);
  const made: (Mesh | InstancedMesh)[] = [];
  const field = MeshBuilder.CreateGround("fields", { width: 600, height: 600 }, scene);
  field.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, -0.02, (BOUNDS.z0 + BOUNDS.z1) / 2);
  field.material = looks.grass;
  field.receiveShadows = true;
  const trunk = MeshBuilder.CreateCylinder("trunk", { diameterTop: 0.22, diameterBottom: 0.34, height: 2.6, tessellation: 8 }, scene);
  trunk.material = looks.bark;
  const crown = MeshBuilder.CreateSphere("crown", { diameter: 2.4, segments: 6 }, scene);
  crown.material = looks.paint("leaves", "#4c7a33", 0.95);
  made.push(field, trunk, crown);
  for (const m of [field, trunk, crown]) m.parent = node;
  trunk.isVisible = crown.isVisible = false;
  TREES.forEach(([x, z, s], i) => {
    const t = trunk.createInstance(`tree ${i}`);
    t.parent = node;
    t.position.set(x, 1.3 * s, z);
    t.scaling.setAll(s);
    made.push(t);
    for (const [dx, dy, dz, k] of [[0, 3, 0, 1], [0.7, 2.5, 0.3, 0.75], [-0.6, 2.6, -0.4, 0.7]] as const) {
      const c = crown.createInstance(`crown ${i}`);
      c.parent = node;
      c.position.set(x + dx * s, dy * s, z + dz * s);
      c.scaling.setAll(k * s * (0.9 + ((i * 7) % 5) * 0.05));
      made.push(c);
    }
  });
  return {
    dispose() {
      for (const m of made) m.dispose();
      node.dispose();
    },
  };
}
