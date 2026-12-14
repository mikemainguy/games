import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene, Vector3 } from "@babylonjs/core";
import type { Vec3 } from "./layout";
import { isGrounded, steer } from "./rules";

export const HEN_RADIUS = 0.25;
export const HEN_MASS = 2;
/** Her top walking speed, m/s. */
export const WALK_SPEED = 3.2;
/** How fast her walking velocity can change per tick, on the ground and in the air (m/s per tick). */
export const GROUND_ACCEL = 0.4;
export const AIR_ACCEL = 0.12;

/** Mabel's body: a sphere that walks towards a velocity, flaps up and gets knocked about. The view draws her over it. */
export interface Hen {
  readonly mesh: Mesh;
  /** As of the last physics step. */
  readonly grounded: boolean;
  /** As of the last physics step. */
  readonly velocity: Readonly<Vec3>;
  /** Where her feet are: the bottom of the sphere. */
  feet(): Vec3;
  /** Before the physics step: nudge her horizontal velocity towards (vx, vz). */
  walk(vx: number, vz: number): void;
  /** Before the physics step: set her vertical speed (a flap, or a glide's cap). */
  rise(vy: number): void;
  /** Before the physics step: a bump sets her whole velocity. */
  knock(v: Vec3): void;
  /** After the physics step: read her velocity and whether she stands on something. */
  observe(groundAt: (x: number, z: number, pad: number, below: number) => number): void;
  dispose(): void;
}

export function createHen(scene: Scene, at: Vec3): Hen {
  const mesh = MeshBuilder.CreateSphere("hen", { diameter: HEN_RADIUS * 2, segments: 8 }, scene);
  mesh.position.set(at.x, at.y + HEN_RADIUS + 0.01, at.z);
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: HEN_MASS, friction: 0.2, restitution: 0 }, scene);
  const body = aggregate.body;
  body.setAngularDamping(4);

  let grounded = true;
  const velocity = { x: 0, y: 0, z: 0 };
  const set = (x: number, y: number, z: number) => {
    body.setLinearVelocity(new Vector3(x, y, z));
    Object.assign(velocity, { x, y, z });
  };

  return {
    mesh,
    get grounded() {
      return grounded;
    },
    velocity,
    feet: () => ({ x: mesh.position.x, y: mesh.position.y - HEN_RADIUS, z: mesh.position.z }),
    walk(vx, vz) {
      const change = steer(velocity, { x: vx, z: vz }, grounded ? GROUND_ACCEL : AIR_ACCEL);
      if (change.x === 0 && change.z === 0) return;
      set(velocity.x + change.x, velocity.y, velocity.z + change.z);
    },
    rise(vy) {
      set(velocity.x, vy, velocity.z);
      if (vy > 0) grounded = false;
    },
    knock(v) {
      set(v.x, v.y, v.z);
      grounded = false;
    },
    observe(groundAt) {
      const v = body.getLinearVelocity();
      Object.assign(velocity, { x: v.x, y: v.y, z: v.z });
      const { x, y, z } = mesh.position;
      const feet = y - HEN_RADIUS;
      grounded = isGrounded(feet, groundAt(x, z, HEN_RADIUS * 0.6, feet + 0.15), v.y);
    },
    dispose() {
      aggregate.dispose();
      mesh.dispose();
    },
  };
}
