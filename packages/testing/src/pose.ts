import type { TransformNode } from "@babylonjs/core";

export interface Pose {
  name: string;
  position: number[];
  /** Quaternion [x, y, z, w], or null if the node has none (physics bodies always have one). */
  rotation: number[] | null;
}

/** Exact transform snapshot of nodes, for comparing runs with toEqual. No rounding. */
export function poseOf(nodes: readonly TransformNode[]): Pose[] {
  return nodes.map((node) => ({
    name: node.name,
    position: node.position.asArray(),
    rotation: node.rotationQuaternion?.asArray() ?? null,
  }));
}
