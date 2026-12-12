import { type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { createRng } from "@g/core";
import { ARENA_RADIUS } from "../sim/layout";
import { WALL_SEGMENTS } from "../sim/terrain";
import type { Looks } from "./looks";

/** Japanese maples in early December: reds and oranges, among evergreens. */
const LEAVES = ["#b83a26", "#d0602a", "#e08a2c", "#9c2f2a", "#3f6b3a", "#4d7a40"];
export const FENCE_HEIGHT = 0.9;
export const TREE_COUNT = 26;

/**
 * Scenery the sim never sees: a low wooden fence over the sim's tall invisible
 * wall (so the camera sees over it), grass out to the hills, and a ring of trees.
 */
export function createDecor(scene: Scene, looks: Looks): TransformNode {
  const root = new TransformNode("decor", scene);
  const add = (mesh: Mesh) => {
    mesh.parent = root;
    mesh.isPickable = false;
    return mesh;
  };

  const meadow = add(MeshBuilder.CreateDisc("meadow", { radius: 120, tessellation: 48 }, scene));
  meadow.rotation.x = Math.PI / 2;
  meadow.position.y = -0.02;
  meadow.material = looks.flat("meadow", "#4a6232");

  const fenceRadius = ARENA_RADIUS + 0.3;
  const width = ((Math.PI * 2 * fenceRadius) / WALL_SEGMENTS) * 1.04;
  for (let i = 0; i < WALL_SEGMENTS; i++) {
    const angle = (i / WALL_SEGMENTS) * Math.PI * 2;
    const rail = add(MeshBuilder.CreateBox(`fence-${i}`, { width, height: FENCE_HEIGHT, depth: 0.35 }, scene));
    rail.position.set(Math.cos(angle) * fenceRadius, FENCE_HEIGHT / 2, Math.sin(angle) * fenceRadius);
    rail.rotation.y = -angle - Math.PI / 2;
    rail.material = looks.wall;
  }

  const rng = createRng(1211);
  const trunk = looks.flat("trunk", "#5a4030");
  for (let i = 0; i < TREE_COUNT; i++) {
    const angle = (i / TREE_COUNT) * Math.PI * 2 + rng.range(-0.08, 0.08);
    const distance = rng.range(16.5, 24);
    const height = rng.range(2.2, 4);
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    const stem = add(MeshBuilder.CreateCylinder(`trunk-${i}`, { diameterTop: 0.25, diameterBottom: 0.4, height, tessellation: 8 }, scene));
    stem.position.set(x, height / 2, z);
    stem.material = trunk;
    const crown = add(MeshBuilder.CreateSphere(`crown-${i}`, { diameter: rng.range(2.4, 3.6), segments: 8 }, scene));
    crown.position.set(x, height + 0.6, z);
    crown.scaling.y = rng.range(0.7, 0.95);
    crown.material = looks.flat("leaves", rng.pick(LEAVES));
  }
  return root;
}
