import { type AssetContainer, Color3, type InstantiatedEntries, type Scene, type TransformNode, type Vector3 } from "@babylonjs/core";
import type { Painter } from "../dress";

/** The props in props.glb (PROPS_MODEL.md), each a root at its own origin, facing the camera. */
export type PropName = "Lantern" | "Bell" | "Clock";

export interface Prop {
  readonly root: TransformNode;
  dispose(): void;
}

export type PlaceProp = (name: PropName, at: Vector3) => Prop | undefined;

const GREY = new Color3(0.5, 0.5, 0.5);

/**
 * Places props from the loaded props.glb: each call copies the file, keeps only the prop asked for (disposing the rest), and stands it
 * at `at`. Every part is repainted with the workshop's own material of the name after its `Prop_` (looks.ts), so
 * props match the room. Without the file, it places nothing, and the room draws its code-built stand-ins.
 */
export function propPlacer(scene: Scene, file: AssetContainer | undefined, paint: Painter): PlaceProp {
  let count = 0;
  return (name, at) => {
    if (!file) return undefined;
    const copy: InstantiatedEntries = file.instantiateModelsToScene((n) => `prop ${count} ${n}`, false);
    const id = count++;
    const top = copy.rootNodes[0] as TransformNode;
    top.position.copyFrom(at);
    let found = false;
    for (const node of [...top.getChildren()] as TransformNode[]) {
      if (node.name === `prop ${id} Prop_${name}`) found = true;
      else node.dispose(); // the file's other props
    }
    for (const mesh of top.getChildMeshes()) {
      const look = mesh.material?.name.match(/Prop_(.+)$/)?.[1];
      if (look) mesh.material = paint(look, GREY);
      mesh.isPickable = false;
    }
    if (!found) {
      copy.dispose();
      return undefined;
    }
    return { root: top, dispose: () => copy.dispose() };
  };
}
