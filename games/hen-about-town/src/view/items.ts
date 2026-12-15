import { type AssetContainer, type Mesh, MeshBuilder, Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { ITEM_SHAPES, grabPoint } from "../levels/itemShapes";
import { type Errands, ITEMS, type Item } from "../sim/errands";
import type { Looks } from "./looks";

/**
 * The day's things to carry, from shapes: a letter with a red seal, a sack of seed, a tin can with its label, a
 * yellow megaphone (lying on its side, handle down), a coffee mug with its handle; or from its file, if it has one
 * (the megaphone: assets/megaphone.glb, scripts/items.py).
 */
function makeItem(scene: Scene, looks: Looks, item: Item, name: string = item, file?: AssetContainer): TransformNode {
  const node = new TransformNode(name, scene);
  if (file) {
    const copy = file.instantiateModelsToScene((n) => `${name} ${n}`, false, { doNotInstantiate: true });
    for (const root of copy.rootNodes) root.parent = node;
    for (const m of node.getChildMeshes()) m.isPickable = false;
    node.setEnabled(false);
    return node;
  }
  const part = (m: Mesh, hex: string, y = 0, { z = 0, pitch = 0 } = {}) => {
    m.parent = node;
    m.position.set(0, y, z);
    m.rotation.x = pitch;
    m.material = looks.paint(`${item} ${hex}`, hex);
    m.isPickable = false;
  };
  if (item === "letter") {
    part(MeshBuilder.CreateBox("letter", { width: 0.24, height: 0.015, depth: 0.16 }, scene), "#f3efe4");
    part(MeshBuilder.CreateCylinder("seal", { diameter: 0.05, height: 0.01 }, scene), "#a3201c", 0.012);
  } else if (item === "seed") {
    part(MeshBuilder.CreateSphere("sack", { diameterX: 0.2, diameterY: 0.24, diameterZ: 0.18, segments: 8 }, scene), "#b8945e", 0.1);
    part(MeshBuilder.CreateCylinder("tie", { diameter: 0.07, height: 0.05 }, scene), "#7a5a33", 0.22);
  } else if (item === "can") {
    part(MeshBuilder.CreateCylinder("can", { diameter: 0.1, height: 0.14, tessellation: 14 }, scene), "#aeb3ba", 0.07);
    part(MeshBuilder.CreateCylinder("label", { diameter: 0.104, height: 0.08, tessellation: 14 }, scene), "#c0392b", 0.07);
  } else if (item === "megaphone") {
    const cone = MeshBuilder.CreateCylinder("megaphone", { diameterTop: 0.05, diameterBottom: 0.17, height: 0.22, tessellation: 14 }, scene);
    part(cone, "#f2c230", 0.09, { pitch: Math.PI / 2 }); // the bell ahead
    part(MeshBuilder.CreateCylinder("mouthpiece", { diameter: 0.05, height: 0.04, tessellation: 10 }, scene), "#2c2c2c", 0.09, { z: -0.13, pitch: Math.PI / 2 });
    part(MeshBuilder.CreateBox("handle", { width: 0.03, height: 0.08, depth: 0.03 }, scene), "#2c2c2c", 0.02, { z: -0.04 });
  } else {
    part(MeshBuilder.CreateCylinder("mug", { diameter: 0.09, height: 0.1, tessellation: 14 }, scene), "#3d6fa8", 0.05);
    part(MeshBuilder.CreateCylinder("coffee", { diameter: 0.08, height: 0.005, tessellation: 14 }, scene), "#4a2c1a", 0.098);
    const handle = MeshBuilder.CreateTorus("mug handle", { diameter: 0.055, thickness: 0.014, tessellation: 12 }, scene);
    part(handle, "#3d6fa8", 0.05, { z: 0.05, pitch: Math.PI / 2 });
  }
  node.setEnabled(false);
  return node;
}

/**
 * How each thing hangs from her beak (in the beak's frame: +z ahead, +y up): the letter by its top edge,
 * seal to the camera behind her; the sack by its tie; the can by its rim; the megaphone by its handle, bell ahead;
 * the mug by its handle.
 */
export const GRIPS: Record<Item, { y: number; z: number; pitch: number; scale: number }> = {
  letter: { y: -0.065, z: 0.01, pitch: -Math.PI / 2, scale: 0.8 },
  seed: { y: -0.17, z: 0.01, pitch: 0, scale: 0.7 },
  can: { y: -0.12, z: 0.02, pitch: 0, scale: 0.8 },
  megaphone: { y: -0.08, z: 0.05, pitch: 0, scale: 0.7 },
  mug: { y: -0.08, z: -0.03, pitch: 0, scale: 0.8 },
};

export interface Items {
  /**
   * Per frame: what she carries hangs from her beak; one waiting on the ground, or dropped, lies there turning slowly
   * so it's seen; one delivered to a spot rests there. One with a neighbour (waiting, or handed over) isn't drawn.
   */
  update(errands: Readonly<Errands>, beak: TransformNode, ms: number): void;
  dispose(): void;
}

/** Items' GLBs (scripts/items.py), by kind: the megaphone. */
export type ItemFiles = Partial<Record<Item, AssetContainer>>;

export function createItems(scene: Scene, looks: Looks, kinds: readonly Item[] = ITEMS.map((i) => i.kind), files: ItemFiles = {}): Items {
  const nodes = kinds.map((kind, i) => makeItem(scene, looks, kind, `item ${i} ${kind}`, files[kind]));
  let spin = 0;
  return {
    update(errands, beak, ms) {
      spin += ms / 1000;
      nodes.forEach((node, i) => {
        const s = errands.items[i];
        const shown = s?.state === "carried" || s?.at !== undefined;
        node.setEnabled(shown);
        if (!shown) return;
        const shape = ITEM_SHAPES[kinds[i]!];
        if (shape && s.turn) {
          // A body (sim/itemBodies.ts): turned as it is; carried, its grab at her beak as drawn, else where it lies.
          node.parent = null;
          node.scaling.setAll(1);
          const turn = (node.rotationQuaternion ??= new Quaternion());
          turn.set(...s.turn);
          if (s.state === "carried") node.position.copyFrom(beak.getAbsolutePosition().subtract(new Vector3(...grabPoint(shape)).applyRotationQuaternion(turn)));
          else node.position.set(s.at!.x, s.at!.y, s.at!.z);
          return;
        }
        node.rotationQuaternion = null;
        if (s.state === "carried") {
          const grip = GRIPS[kinds[i]!];
          node.parent = beak;
          node.position.set(0, grip.y, grip.z);
          node.rotation.set(grip.pitch, 0, 0);
          node.scaling.setAll(grip.scale);
          return;
        }
        const at = s.at!;
        const waiting = s.state !== "done";
        node.parent = null;
        node.rotation.set(0, waiting ? spin + i : 0, 0);
        node.scaling.setAll(1);
        node.position.set(at.x, at.y + (waiting ? 0.05 + Math.sin(spin * 3 + i) * 0.03 : 0), at.z);
      });
    },
    dispose() {
      for (const node of nodes) node.dispose();
    },
  };
}
