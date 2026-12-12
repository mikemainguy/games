import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { ARENA_RADIUS, type Layout, type Rock } from "./layout";
import { TERRAIN_GROUP } from "./monkey";

export const WALL_SEGMENTS = 20;
/** Taller than any monkey can jump; the view hides it behind a low fence. */
export const WALL_HEIGHT = 3;

export interface Terrain {
  readonly ground: Mesh;
  readonly walls: readonly Mesh[];
  readonly mountain: readonly Mesh[];
  readonly perches: readonly Mesh[];
  dispose(): void;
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

  return {
    ground,
    walls,
    mountain,
    perches,
    dispose() {
      for (const aggregate of aggregates) aggregate.dispose();
      for (const mesh of [ground, ...walls, ...mountain, ...perches]) mesh.dispose();
    },
  };
}
