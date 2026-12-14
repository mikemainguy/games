import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene, Vector3 } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { type Vec3, isGrounded, steer } from "./rules";

/** Collision groups (@g/physics): monkeys are movers that stand on the terrain but pass through each other, so friends never shove Punch off a ledge; they keep apart by steering instead (`space.ts`, dec-jkc7g1h). */
export const TERRAIN_GROUP = COLLISION_GROUPS.terrain;
export const MONKEY_GROUP = COLLISION_GROUPS.mover;

/** How fast a monkey's walking velocity can change per tick, on the ground and in the air (m/s per tick). */
export const GROUND_ACCEL = 0.45;
export const AIR_ACCEL = 0.12;

export interface MonkeyOptions {
  name: string;
  radius: number;
  mass: number;
  /** Where its feet start. */
  feet: Vec3;
}

/** A monkey's body: a sphere that walks towards a velocity and leaps. The view draws the monkey over it. */
export interface Monkey {
  readonly mesh: Mesh;
  readonly radius: number;
  /** As of the last physics step. */
  readonly grounded: boolean;
  /** As of the last physics step. */
  readonly velocity: Readonly<Vec3>;
  /** Where its feet are: the bottom of the sphere. */
  feet(): Vec3;
  /** Before the physics step: nudge its horizontal velocity towards (vx, vz). */
  walk(vx: number, vz: number): void;
  /** Before the physics step: take off with this velocity. Only call it when grounded. */
  leap(vx: number, vy: number, vz: number): void;
  /** After the physics step: read its velocity and whether it stands on the ground beneath. */
  observe(groundAt: (x: number, z: number, pad: number) => number): void;
  dispose(): void;
}

export function createMonkey(scene: Scene, { name, radius, mass, feet }: MonkeyOptions): Monkey {
  const mesh = MeshBuilder.CreateSphere(name, { diameter: radius * 2, segments: 8 }, scene);
  mesh.position.set(feet.x, feet.y + radius + 0.01, feet.z);
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass, friction: 0.3, restitution: 0 }, scene);
  aggregate.shape.filterMembershipMask = MONKEY_GROUP;
  aggregate.shape.filterCollideMask = TERRAIN_GROUP;
  const body = aggregate.body;
  body.setAngularDamping(3);

  let grounded = true;
  const velocity = { x: 0, y: 0, z: 0 };

  return {
    mesh,
    radius,
    get grounded() {
      return grounded;
    },
    velocity,
    feet: () => ({ x: mesh.position.x, y: mesh.position.y - radius, z: mesh.position.z }),
    walk(vx, vz) {
      const change = steer(velocity, { x: vx, z: vz }, grounded ? GROUND_ACCEL : AIR_ACCEL);
      if (change.x !== 0 || change.z !== 0) body.applyImpulse(new Vector3(change.x * mass, 0, change.z * mass), mesh.position);
    },
    leap(vx, vy, vz) {
      body.setLinearVelocity(new Vector3(vx, vy, vz));
      grounded = false;
    },
    observe(groundAt) {
      const v = body.getLinearVelocity();
      velocity.x = v.x;
      velocity.y = v.y;
      velocity.z = v.z;
      const { x, y, z } = mesh.position;
      grounded = isGrounded(y - radius, groundAt(x, z, radius * 0.7), v.y);
    },
    dispose() {
      aggregate.dispose();
      mesh.dispose();
    },
  };
}
