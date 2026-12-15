import { MeshBuilder, Quaternion, type Scene, TransformNode } from "@babylonjs/core";
import type { Feathers } from "../sim/feathers";
import type { Looks } from "./looks";

export interface Plumes {
  /**
   * Per frame: each feather in her beak (across it, quill and all), lying on the grass (bobbing and turning slowly
   * so it's seen), or where its body is as it floats down (featherBodies.ts), turned as it is.
   */
  update(feathers: Readonly<Feathers>, beak: TransformNode, ms: number): void;
  dispose(): void;
}

/** The day's feathers (src/sim/feathers.ts), from shapes: a long white vane on a quill. */
export function createPlumes(scene: Scene, looks: Looks, count: number): Plumes {
  const nodes = Array.from({ length: count }, (_, i) => {
    const node = new TransformNode(`plume ${i}`, scene);
    const vane = MeshBuilder.CreateSphere(`plume ${i} vane`, { diameterX: 0.07, diameterY: 0.012, diameterZ: 0.32, segments: 8 }, scene);
    const quill = MeshBuilder.CreateCylinder(`plume ${i} quill`, { diameter: 0.008, height: 0.38, tessellation: 6 }, scene);
    quill.rotation.x = Math.PI / 2;
    quill.position.z = -0.02;
    vane.material = looks.paint("plume vane", "#f6f3ec");
    quill.material = looks.paint("plume quill", "#d6cbb6");
    for (const m of [vane, quill]) Object.assign(m, { parent: node, isPickable: false });
    return node;
  });
  let t = 0;
  return {
    update(feathers, beak, ms) {
      t += ms / 1000;
      nodes.forEach((node, i) => {
        const f = feathers.list[i];
        node.setEnabled(f !== undefined);
        if (!f) return;
        if (f.state === "floating" && f.turn) {
          node.parent = null;
          node.position.set(f.x, f.y, f.z);
          node.rotationQuaternion = Quaternion.FromArray(f.turn);
          return;
        }
        node.rotationQuaternion = null;
        if (f.state === "held") {
          node.parent = beak;
          node.position.set(0, -0.01, 0.03);
          node.rotation.set(-0.3, Math.PI / 2, 1.3); // across her beak, its face to the camera behind her, one tip up
          return;
        }
        node.parent = null; // lying (or just let go, its body not made yet)
        node.position.set(f.x, f.y + 0.06 + Math.sin(t * 3 + i) * 0.03, f.z);
        node.rotation.set(0, t * 0.8 + i, 0);
      });
    },
    dispose() {
      for (const node of nodes) node.dispose();
    },
  };
}
