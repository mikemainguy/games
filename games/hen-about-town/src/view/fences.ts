import { type InstancedMesh, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import type { Box } from "../sim/layout";
import type { Looks } from "./looks";

/** Pickets stand this far apart along a fence. */
export const PICKET_GAP = 0.16;

/** Where a fence's pickets stand: along its long side, from end to end. */
export function picketSpots(b: Box): { x: number; z: number }[] {
  const alongX = b.x1 - b.x0 >= b.z1 - b.z0;
  const [from, to] = alongX ? [b.x0, b.x1] : [b.z0, b.z1];
  const mid = alongX ? (b.z0 + b.z1) / 2 : (b.x0 + b.x1) / 2;
  const spots: { x: number; z: number }[] = [];
  for (let s = from + PICKET_GAP / 2; s < to; s += PICKET_GAP) spots.push(alongX ? { x: s, z: mid } : { x: mid, z: s });
  return spots;
}

/** A picket fence over a fence box (which stays as the collider, unseen): two rails and a row of pickets. */
export function createFence(scene: Scene, looks: Looks, b: Box, picket: Mesh, parent: TransformNode): (Mesh | InstancedMesh)[] {
  const made: (Mesh | InstancedMesh)[] = [];
  const h = b.y1 - b.y0;
  const alongX = b.x1 - b.x0 >= b.z1 - b.z0;
  for (const y of [h * 0.3, h * 0.75]) {
    const rail = MeshBuilder.CreateBox(`${b.name} rail`, { width: alongX ? b.x1 - b.x0 : 0.04, height: 0.06, depth: alongX ? 0.04 : b.z1 - b.z0 }, scene);
    rail.position.set((b.x0 + b.x1) / 2, b.y0 + y, (b.z0 + b.z1) / 2);
    rail.material = looks.wood;
    rail.parent = parent;
    made.push(rail);
  }
  for (const { x, z } of picketSpots(b)) {
    const p = picket.createInstance(`${b.name} picket`);
    p.parent = parent;
    p.position.set(x, b.y0 + h / 2, z);
    p.scaling.y = h;
    if (!alongX) p.rotation.y = Math.PI / 2;
    made.push(p);
  }
  return made;
}

/** The source every picket is an instance of: 1 m tall (each is scaled to its fence), hidden itself. */
export function createPicket(scene: Scene, looks: Looks, parent: TransformNode): Mesh {
  const picket = MeshBuilder.CreateBox("picket", { width: 0.08, height: 1, depth: 0.03 }, scene);
  picket.material = looks.wood;
  picket.parent = parent;
  picket.isVisible = false;
  return picket;
}
