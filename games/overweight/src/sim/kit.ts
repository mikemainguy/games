import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { inGroup } from "./groups";
import type { Vec3 } from "./vec";

export type BlockKind = "floor" | "wall" | "glass" | "ledge" | "step" | "vat" | "shelf" | "door";

/** A static box in the terrain group: floors, walls, ledges, steps. `at` is its centre. */
export function block(scene: Scene, name: string, kind: BlockKind, at: Vec3, size: Vec3): { mesh: Mesh; dispose(): void } {
  const mesh = MeshBuilder.CreateBox(name, { width: size.x, height: size.y, depth: size.z }, scene);
  mesh.position.set(at.x, at.y, at.z);
  mesh.metadata = { kind };
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: 0.8, restitution: 0 }, scene);
  inGroup(aggregate.shape, "terrain");
  return {
    mesh,
    dispose() {
      aggregate.dispose();
      mesh.dispose();
    },
  };
}

/** A gap in the back wall: from x0 to x1, from `sill` (default 0, the floor) up to `height`. */
export interface Doorway {
  x0: number;
  x1: number;
  height: number;
  sill?: number;
}

export interface ShellSpec {
  width: number;
  depth: number;
  height: number;
  /** Gaps in the back wall (z = +depth/2), left to right. */
  doorways?: Doorway[];
  /** Leave the floor out, for a room that builds its own (one with a pit). */
  noFloor?: boolean;
}

export const WALL = 0.3;

/**
 * A room's box: the floor (its top at y = 0), the back wall and the two side walls, but no front wall, so the camera
 * looks in like a dollhouse (through `glass`, which the view leaves out). Interior: x from -width/2 to width/2, z from -depth/2 to depth/2.
 */
export function shell(scene: Scene, { width, depth, height, doorways = [], noFloor = false }: ShellSpec) {
  const parts = noFloor ? [] : [block(scene, "floor", "floor", { x: 0, y: -0.25, z: 0 }, { x: width + 2 * WALL, y: 0.5, z: depth + 6 })];
  const [hw, hd] = [width / 2, depth / 2];
  // The dollhouse's open front: glass nobody sees, so nothing rolls or walks off the stage.
  parts.push(block(scene, "front glass", "glass", { x: 0, y: height / 2, z: -hd - WALL / 2 }, { x: width, y: height + 2, z: WALL }));
  for (const side of [-1, 1]) {
    parts.push(block(scene, "side wall", "wall", { x: side * (hw + WALL / 2), y: height / 2, z: 0 }, { x: WALL, y: height, z: depth }));
  }
  // The back wall, in pieces round its doorways, with a lintel over each.
  let x = -hw - WALL;
  const z = hd + WALL / 2;
  const sorted = [...doorways].sort((a, b) => a.x0 - b.x0);
  for (const d of sorted) {
    if (d.x0 > x) parts.push(block(scene, "back wall", "wall", { x: (x + d.x0) / 2, y: height / 2, z }, { x: d.x0 - x, y: height, z: WALL }));
    const over = height - d.height;
    if (over > 0) parts.push(block(scene, "lintel", "wall", { x: (d.x0 + d.x1) / 2, y: d.height + over / 2, z }, { x: d.x1 - d.x0, y: over, z: WALL }));
    if (d.sill) parts.push(block(scene, "sill", "wall", { x: (d.x0 + d.x1) / 2, y: d.sill / 2, z }, { x: d.x1 - d.x0, y: d.sill, z: WALL }));
    x = d.x1;
  }
  const end = hw + WALL;
  if (end > x) parts.push(block(scene, "back wall", "wall", { x: (x + end) / 2, y: height / 2, z }, { x: end - x, y: height, z: WALL }));
  return parts;
}
