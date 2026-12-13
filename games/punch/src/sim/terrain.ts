import { Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene, VertexData } from "@babylonjs/core";
import { ARENA_RADIUS, type Layout, type Rock } from "./layout";
import { TERRAIN_GROUP } from "./monkey";
import { type Slab, slabCorners } from "./slab";

export const WALL_SEGMENTS = 20;
/** Taller than any monkey can jump; the view hides it behind a low fence. */
export const WALL_HEIGHT = 3;

export interface Terrain {
  readonly ground: Mesh;
  readonly walls: readonly Mesh[];
  readonly mountain: readonly Mesh[];
  readonly perches: readonly Mesh[];
  /** Monkey Mountain's pieces, in the layout's order: plain hulls the view draws over (`?enclosure=2`). */
  readonly slabs: readonly Mesh[];
  dispose(): void;
}

/** Whether the footprint goes round clockwise seen from above (+y). */
const clockwise = ({ points }: Slab) =>
  points.reduce((sum, a, i) => {
    const b = points[(i + 1) % points.length]!;
    return sum + (a.x * b.z - b.x * a.z);
  }, 0) > 0;

/** Triangles for a prism whose corners alternate floor, top round the footprint: the top as a fan, then each side. */
export function prismFaces(n: number, cw: boolean): number[] {
  const faces: number[] = [];
  const tri = (a: number, b: number, c: number) => faces.push(...(cw ? [a, b, c] : [a, c, b]));
  for (let i = 1; i + 1 < n; i++) tri(1, 2 * i + 1, 2 * i + 3);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(2 * i, 2 * j, 2 * i + 1);
    tri(2 * i + 1, 2 * j, 2 * j + 1);
  }
  return faces;
}

/** The enclosure as static bodies: floor, a ring of wall, the mountain's tiers and the perches. */
export function createTerrain(scene: Scene, layout: Layout): Terrain {
  const aggregates: PhysicsAggregate[] = [];
  const solid = (mesh: Mesh, shape: PhysicsShapeType) => {
    const aggregate = new PhysicsAggregate(mesh, shape, { mass: 0, friction: 0.8, restitution: 0 }, scene);
    aggregate.shape.filterMembershipMask = TERRAIN_GROUP;
    aggregates.push(aggregate);
    return mesh;
  };
  const rock = (name: string, { x, z, radius, top }: Rock) => {
    const mesh = MeshBuilder.CreateCylinder(name, { diameter: radius * 2, height: top, tessellation: 28 }, scene);
    mesh.position.set(x, top / 2, z);
    return solid(mesh, PhysicsShapeType.CYLINDER);
  };

  /** A slab as a convex hull: its corners on the floor and on its top. The mesh is only for the physics; the view draws its own. */
  const slab = (name: string, piece: Slab) => {
    const corners = slabCorners(piece, -0.1);
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = corners.flatMap(({ x, y, z }) => [x, y, z]);
    data.indices = prismFaces(piece.points.length, clockwise(piece));
    data.applyToMesh(mesh);
    mesh.convertToFlatShadedMesh();
    return solid(mesh, PhysicsShapeType.CONVEX_HULL);
  };

  const ground = MeshBuilder.CreateCylinder("ground", { diameter: (ARENA_RADIUS + 1.5) * 2, height: 1, tessellation: 64 }, scene);
  ground.position.y = -0.5;
  solid(ground, PhysicsShapeType.CYLINDER);

  const wallRadius = ARENA_RADIUS + 0.3;
  const width = ((Math.PI * 2 * wallRadius) / WALL_SEGMENTS) * 1.08;
  const walls = Array.from({ length: WALL_SEGMENTS }, (_, i) => {
    const angle = (i / WALL_SEGMENTS) * Math.PI * 2;
    const mesh = MeshBuilder.CreateBox(`wall-${i}`, { width, height: WALL_HEIGHT, depth: 0.6 }, scene);
    mesh.position.set(Math.cos(angle) * wallRadius, WALL_HEIGHT / 2, Math.sin(angle) * wallRadius);
    mesh.rotation.y = -angle - Math.PI / 2; // its width runs along the ring
    return solid(mesh, PhysicsShapeType.BOX);
  });

  const mountain = layout.mountain.map((tier, i) => rock(`mountain-${i}`, tier));
  const perches = layout.perches.map((perch, i) => rock(`perch-${i}`, perch));
  const slabs = layout.slabs.map((piece, i) => slab(`slab-${i}`, piece));

  return {
    ground,
    walls,
    mountain,
    perches,
    slabs,
    dispose() {
      for (const aggregate of aggregates) aggregate.dispose();
      for (const mesh of [ground, ...walls, ...mountain, ...perches, ...slabs]) mesh.dispose();
    },
  };
}
