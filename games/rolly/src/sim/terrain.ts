import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { CELL, type Cell, type Level, cellCenter } from "./level";

/** How far below tier 0 every column reaches, so the island looks solid. */
const BASE_Y = -1;

export interface Block {
  cell: Cell;
  mesh: Mesh;
}

export interface Terrain {
  blocks: Block[];
  dispose(): void;
}

/** One static box per solid cell, from BASE_Y up to its tier, created in level order. */
export function createTerrain(scene: Scene, level: Level): Terrain {
  const blocks: Block[] = [];
  const bodies: PhysicsAggregate[] = [];
  for (const cell of level.cells) {
    const height = cell.height - BASE_Y;
    const mesh = MeshBuilder.CreateBox(`block-${cell.col}-${cell.row}`, { width: CELL, height, depth: CELL }, scene);
    const { x, z } = cellCenter(level, cell);
    mesh.position.set(x, BASE_Y + height / 2, z);
    bodies.push(new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: 0.9 }, scene));
    blocks.push({ cell, mesh });
  }
  return {
    blocks,
    dispose() {
      for (const body of bodies) body.dispose();
      for (const { mesh } of blocks) mesh.dispose();
    },
  };
}
