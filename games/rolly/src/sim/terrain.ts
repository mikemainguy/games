import {
  Mesh,
  PhysicsBody,
  PhysicsMotionType,
  PhysicsShape,
  PhysicsShapeType,
  type Scene,
  VertexData,
} from "@babylonjs/core";
import { type Geometry, terrainGeometry } from "./geometry";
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

interface Built {
  grid: HeightGrid;
  geometry: Geometry;
  heightFieldData: Float32Array;
}
/**
 * Each level's computed terrain, by corner radius, kept for the visit: building it is the slow
 * part of loading a level, and it never changes, so restarts and return visits skip it.
 */
const built = new WeakMap<Level, Map<number | undefined, Built>>();
export function buildTerrain(level: Level, corner?: number): Built {
  let byCorner = built.get(level);
  if (!byCorner) built.set(level, (byCorner = new Map()));
  let b = byCorner.get(corner);
  if (!b) {
    const grid = sampleLevel(level, { corner });
    b = { grid, geometry: terrainGeometry(grid), heightFieldData: babylonHeightFieldData(grid) };
    byCorner.set(corner, b);
  }
  return b;
}

/** One heightfield body and one mesh for the whole level, both from the same exact shape (dec-qna9g6a). `corner`: see outline.ts. */
export function createTerrain(scene: Scene, level: Level, corner?: number): Terrain {
  const { grid, geometry, heightFieldData } = buildTerrain(level, corner);
  const { positions, indices, tiers, normals, walls } = geometry;
  const mesh = new Mesh("terrain", scene);
  const data = new VertexData();
  // Copies: the cached arrays stay untouched whatever Babylon or the view does to this mesh's.
  data.positions = new Float32Array(positions);
  data.indices = new Uint32Array(indices);
  data.normals = new Float32Array(normals); // exact, from the shape: not averaged from the triangles
  data.applyToMesh(mesh);

  const shape = new PhysicsShape(
    {
      type: PhysicsShapeType.HEIGHTFIELD,
      parameters: {
        heightFieldSizeX: grid.sizeX,
        heightFieldSizeZ: grid.sizeZ,
        numHeightFieldSamplesX: grid.numX,
        numHeightFieldSamplesZ: grid.numZ,
        heightFieldData: new Float32Array(heightFieldData),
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
