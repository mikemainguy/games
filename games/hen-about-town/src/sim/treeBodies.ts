import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import type { Tree } from "../levels";
import { MIN_TRUNK, treeShape, trunkHeight } from "../levels/treeKinds";

/**
 * The trees' trunks (a level's `trees`): a static cylinder each, from the ground to where its crown starts, in the
 * terrain group as the boxes are, so she bumps into them and a tumble lands against them (pri-zwekg6t). The crowns
 * have no body: she flies through the leaves. The meshes are the sim's own and never show.
 */
export function createTrunks(scene: Scene, trees: readonly Tree[], friction: number) {
  const made = trees.map((t, i) => {
    const s = treeShape(t.kind, t.scale);
    const height = trunkHeight(s);
    const mesh = MeshBuilder.CreateCylinder(`trunk ${i + 1}`, { diameter: 2 * Math.max(MIN_TRUNK, s.trunk), height, tessellation: 10 }, scene);
    mesh.position.set(t.at.x, height / 2, t.at.z);
    mesh.isVisible = false;
    mesh.isPickable = false;
    const body = new PhysicsAggregate(mesh, PhysicsShapeType.CYLINDER, { mass: 0, friction, restitution: 0 }, scene);
    body.shape.filterMembershipMask = COLLISION_GROUPS.terrain;
    return { mesh, body };
  });
  return {
    meshes: made.map((m) => m.mesh),
    dispose() {
      for (const { mesh, body } of made) {
        body.dispose();
        mesh.dispose();
      }
    },
  };
}
