import { PhysicsBody, PhysicsMotionType, PhysicsShapeSphere, type Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import type { Vec3 } from "./vec";

/**
 * A fixed point to hang joints from: a static body that collides with nothing (as Hen About Town's gate post).
 * `turn` turns its frame, so a hinge on it can run along any horizontal axis.
 */
export function createAnchor(scene: Scene, name: string, at: Vec3, turn?: Quaternion): { node: TransformNode; body: PhysicsBody; dispose(): void } {
  const node = new TransformNode(name, scene);
  node.position.set(at.x, at.y, at.z);
  if (turn) node.rotationQuaternion = turn.clone();
  const body = new PhysicsBody(node, PhysicsMotionType.STATIC, false, scene);
  body.shape = new PhysicsShapeSphere(Vector3.Zero(), 0.02, scene);
  body.shape.filterMembershipMask = 0;
  body.shape.filterCollideMask = 0;
  return {
    node,
    body,
    dispose() {
      body.shape?.dispose();
      body.dispose();
      node.dispose();
    },
  };
}
