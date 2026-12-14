import { type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { ERRANDS, type Item } from "../sim/errands";
import type { Looks } from "./looks";

/** The day's three things to carry, from shapes: a letter with a red seal, a sack of seed, a plum pie. */
function makeItem(scene: Scene, looks: Looks, item: Item): TransformNode {
  const node = new TransformNode(item, scene);
  const part = (m: Mesh, hex: string, y = 0) => {
    m.parent = node;
    m.position.y = y;
    m.material = looks.paint(`${item} ${hex}`, hex);
    m.isPickable = false;
  };
  if (item === "letter") {
    part(MeshBuilder.CreateBox("letter", { width: 0.24, height: 0.015, depth: 0.16 }, scene), "#f3efe4");
    part(MeshBuilder.CreateCylinder("seal", { diameter: 0.05, height: 0.01 }, scene), "#a3201c", 0.012);
  } else if (item === "seed") {
    part(MeshBuilder.CreateSphere("sack", { diameterX: 0.2, diameterY: 0.24, diameterZ: 0.18, segments: 8 }, scene), "#b8945e", 0.1);
    part(MeshBuilder.CreateCylinder("tie", { diameter: 0.07, height: 0.05 }, scene), "#7a5a33", 0.22);
  } else {
    part(MeshBuilder.CreateCylinder("pie", { diameter: 0.28, height: 0.06, tessellation: 16 }, scene), "#d39a52", 0.03);
    part(MeshBuilder.CreateCylinder("plums", { diameter: 0.2, height: 0.02, tessellation: 16 }, scene), "#6b2550", 0.065);
  }
  node.setEnabled(false);
  return node;
}

export interface Items {
  /** Per frame: what she carries rides on her back; a dropped one lies where it fell, turning slowly so it's seen. */
  update(state: { index: number; carrying: boolean; dropped?: { x: number; y: number; z: number } }, back: TransformNode, ms: number): void;
  dispose(): void;
}

export function createItems(scene: Scene, looks: Looks): Items {
  const items = new Map(ERRANDS.map(({ item }) => [item, makeItem(scene, looks, item)]));
  let spin = 0;
  return {
    update({ index, carrying, dropped }, back, ms) {
      spin += ms / 1000;
      const current = ERRANDS[index]?.item;
      for (const [item, node] of items) {
        const shown = item === current && (carrying || dropped !== undefined);
        node.setEnabled(shown);
        if (!shown) continue;
        if (carrying) {
          node.parent = back;
          node.position.set(0, 0, 0);
          node.rotation.y = 0;
        } else if (dropped) {
          node.parent = null;
          node.position.set(dropped.x, dropped.y + 0.05 + Math.sin(spin * 3) * 0.03, dropped.z);
          node.rotation.y = spin;
        }
      }
    },
    dispose() {
      for (const node of items.values()) node.dispose();
    },
  };
}
