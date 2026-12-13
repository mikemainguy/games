import { Matrix, Quaternion, type TransformNode, Vector3 } from "@babylonjs/core";

/** The GLB rig's bones a turn bends, and each one's share of the bend: the spine, neck and head lead; the tail swings out. */
export const BEND_CHAIN: readonly [string, number][] = [
  ["Bip01_Spine", 0.12],
  ["Bip01_Spine1", 0.16],
  ["Bip01_Spine2", 0.17],
  ["Bip01_Neck", 0.22],
  ["Bip01_Head", 0.33],
  ["BN_Tail_01", -0.25],
  ["BN_Tail_02", -0.25],
  ["BN_Tail_03", -0.2],
];

const UP = Vector3.Up();
const inverse = new Matrix();
const axis = new Vector3();

/**
 * Bends a rig into a turn after its clips have posed it this frame: each bone turns about the world's
 * vertical by its share of `bend` (positive turns right, like the model's yaw). The bones' own axes
 * differ (a Biped rig's do), so the vertical is found in each bone's parent's frame, every frame.
 * `nodes` are the rig's bones, highest first; the model's ancestors are brought up to date first.
 */
export function bendInto(nodes: readonly [TransformNode, number][], bend: number, ancestors: readonly TransformNode[]): void {
  if (Math.abs(bend) < 1e-4) return;
  for (const a of ancestors) a.computeWorldMatrix(true);
  for (const [node, share] of nodes) {
    const parent = node.parent as TransformNode | null;
    if (!parent) continue;
    const world = parent.computeWorldMatrix(true);
    world.invertToRef(inverse);
    Vector3.TransformNormalToRef(UP, inverse, axis);
    if (axis.lengthSquared() < 1e-12) continue;
    axis.normalize();
    // A mirrored frame (glTF's handedness flip) turns the other way round the same axis.
    const sign = world.determinant() < 0 ? -1 : 1;
    // Babylon's yaw turns +z towards +x: clockwise from above, which is a negative turn about +y.
    const turn = Quaternion.RotationAxis(axis, sign * share * bend);
    node.rotationQuaternion ??= Quaternion.FromEulerVector(node.rotation);
    node.rotationQuaternion = turn.multiply(node.rotationQuaternion);
    node.computeWorldMatrix(true);
  }
}
