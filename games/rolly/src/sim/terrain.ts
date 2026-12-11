import {
  Mesh,
  PhysicsBody,
  PhysicsMotionType,
  PhysicsShape,
  PhysicsShapeType,
  type Scene,
  VertexData,
} from "@babylonjs/core";
import { terrainGeometry } from "./geometry";
import { type HeightGrid, babylonHeightFieldData, sampleLevel } from "./heights";
import type { Level } from "./level";

export interface Terrain {
  /** The whole island as one mesh. The view colours it by tier. */
  mesh: Mesh;
  /** The samples the heightfield was built from, and the exact shape behind them. */
  grid: HeightGrid;
  /** Per mesh vertex: the tier whose colour it takes. */
  tiers: number[];
  /** The mesh vertices that belong to walls. */
  walls: Set<number>;
  dispose(): void;
}

/** One heightfield body and one mesh for the whole level, both from the same exact shape (dec-qna9g6a). `corner`: see outline.ts. */
export function createTerrain(scene: Scene, level: Level, corner?: number): Terrain {
  const grid = sampleLevel(level, { corner });
  const { positions, indices, tiers, normals, walls } = terrainGeometry(grid);
  const mesh = new Mesh("terrain", scene);
  const data = new VertexData();
  data.positions = positions;
  data.indices = indices;
  data.normals = normals; // exact, from the shape: not averaged from the triangles
  data.applyToMesh(mesh);

  const shape = new PhysicsShape(
    {
      type: PhysicsShapeType.HEIGHTFIELD,
      parameters: {
        heightFieldSizeX: grid.sizeX,
        heightFieldSizeZ: grid.sizeZ,
        numHeightFieldSamplesX: grid.numX,
        numHeightFieldSamplesZ: grid.numZ,
        heightFieldData: babylonHeightFieldData(grid),
      },
    },
    scene,
  );
  shape.material = { friction: 0.9, restitution: 0 };
  const body = new PhysicsBody(mesh, PhysicsMotionType.STATIC, false, scene);
  body.shape = shape;

  return {
    mesh,
    grid,
    tiers,
    walls,
    dispose() {
      body.dispose();
      shape.dispose();
      mesh.dispose();
    },
  };
}
