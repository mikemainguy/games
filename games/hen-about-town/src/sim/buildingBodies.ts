import { Mesh, PhysicsAggregate, PhysicsShapeType, type Scene, VertexData } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { BUILDING_KINDS } from "../levels/buildingKinds";
import type { Box } from "./layout";

/**
 * A western building's body (a level's `buildings`): its convex hull, from scripts/buildings.py, where it stands and
 * turned its way. So Mabel lands on its real roof and the feather slides off it (pri-zwekg6t), where a box would be
 * flat-topped. The mesh is the sim's own and never shows: the view puts the building's model over it.
 */
export function createHullMesh(scene: Scene, box: Box): Mesh {
  const { kind, yaw } = box.model!;
  const mesh = hullMesh(scene, box.name, BUILDING_KINDS[kind].hull);
  mesh.position.set((box.x0 + box.x1) / 2, 0, (box.z0 + box.z1) / 2);
  mesh.rotation.y = yaw;
  mesh.isVisible = false;
  return mesh;
}

/** A hidden mesh of a hull's points, given in glTF's frame: the glTF loader mirrors x into Babylon's left-handed one. */
export function hullMesh(scene: Scene, name: string, hull: readonly (readonly number[])[]): Mesh {
  const mesh = new Mesh(name, scene);
  const positions = hull.flatMap(([x, y, z]) => [-x!, y!, z!]);
  const data = new VertexData();
  data.positions = positions;
  data.indices = Array.from({ length: positions.length / 3 - 2 }, (_, i) => [0, i + 1, i + 2]).flat(); // a fan: the hull only reads points
  data.applyToMesh(mesh);
  mesh.isVisible = false;
  return mesh;
}

/** A static convex-hull body for `mesh`, in the terrain group as the boxes are. */
export function hullBody(scene: Scene, mesh: Mesh, friction: number): PhysicsAggregate {
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.CONVEX_HULL, { mass: 0, friction, restitution: 0 }, scene);
  aggregate.shape.filterMembershipMask = COLLISION_GROUPS.terrain;
  return aggregate;
}
