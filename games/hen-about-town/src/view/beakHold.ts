import { Matrix, type TransformNode, Vector3 } from "@babylonjs/core";

/** Her head's tilt when level, from head bone to beak (rad; negative is up): measured at rest in scripts/hen.py (head y -0.198 z 0.407, beak y -0.275 z 0.415). */
export const LEVEL_PITCH = Math.atan2(-0.008, 0.077);

/** How something in her beak sits, in her root's frame: at the beak, tilted (`pitch`, about x) and turned (`yaw`, about y) with her head. */
export interface Hold {
  at: Vector3;
  pitch: number;
  yaw: number;
}

/** The hold from her head and beak, both in her root's frame. No head to aim from: level, facing ahead. */
export function holdFrom(beak: Vector3, head?: Vector3): Hold {
  if (!head) return { at: beak, pitch: 0, yaw: 0 };
  const d = beak.subtract(head);
  return { at: beak, pitch: Math.atan2(-d.y, Math.hypot(d.x, d.z)) - LEVEL_PITCH, yaw: Math.atan2(d.x, d.z) };
}

const inverse = new Matrix();
/**
 * Where `node` is in `root`'s frame, from both their last-drawn world matrices: read before moving
 * the root this frame, so the hold doesn't trail her by a frame of movement.
 */
export function inFrameOf(root: TransformNode, node: TransformNode): Vector3 {
  root.getWorldMatrix().invertToRef(inverse);
  return Vector3.TransformCoordinates(node.getAbsolutePosition(), inverse);
}
