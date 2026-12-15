import { type Mesh, MeshBuilder, PhysicsAggregate, type PhysicsBody, PhysicsShapeType, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { COLLISION_GROUPS, createPuck } from "@g/physics";
import type { Vec3 } from "./layout";
import { isGrounded, steer } from "./rules";
import { type Tumble, createTumble, settleStep } from "./tumble";
import { SETTINGS } from "../settings";

export const HEN_RADIUS = SETTINGS.hen.radius;
export const HEN_MASS = SETTINGS.hen.mass;
/** Her top walking speed, m/s. */
export const WALK_SPEED = SETTINGS.hen.walkSpeed;
/** How fast her walking velocity can change per tick, on the ground and in the air (m/s per tick). */
export const GROUND_ACCEL = SETTINGS.hen.groundAccel;
export const AIR_ACCEL = SETTINGS.hen.airAccel;

/** Something she touched in the last physics step, and where. */
export interface Contact {
  body: PhysicsBody;
  point: Vec3;
}

const STILL = { x: 0, z: 0 };

/**
 * How she moves. "scripted" (the default): her velocity is set each tick and riding is a rule (she takes on what
 * she stands on). "physics" (`?physics`, dark till it's tuned): a puck moved by impulses (puck.ts).
 */
export type Movement = typeof SETTINGS.switches.movement;

type GroundAt = (x: number, z: number, pad: number, below: number) => number;
type Moves = Pick<Hen, "grounded" | "velocity" | "walk" | "rise" | "knock" | "observe" | "tumble" | "startTumble" | "endTumble">;

/** Mabel's body: a sphere that walks towards a velocity, flaps up and gets knocked about. The view draws her over it. */
export interface Hen {
  readonly mesh: Mesh;
  /** As of the last physics step. */
  readonly grounded: boolean;
  /** As of the last physics step. */
  readonly velocity: Readonly<Vec3>;
  /** What she touched in the last physics step. */
  readonly contacts: readonly Contact[];
  /** Where her feet are: the bottom of the sphere. */
  feet(): Vec3;
  /** Before the physics step: nudge her horizontal velocity, relative to what she last stood on, towards (vx, vz). */
  walk(vx: number, vz: number): void;
  /** Before the physics step: set her vertical speed (a flap, or a glide's cap). */
  rise(vy: number): void;
  /** Before the physics step: a bump sets her whole velocity. */
  knock(v: Vec3): void;
  /**
   * After the physics step: read her velocity and whether she stands on something: the ground's boxes, or
   * something moving at `platform` (a vehicle) under her feet. Standing on something moving carries her: her
   * walking stays relative to what she last stood on, so stepping (or landing) onto it takes on its speed.
   */
  observe(groundAt: GroundAt, platform?: { x: number; z: number }): void;
  /** Physics movement: her tumble after a bump (a rolling ball, her parts flopping), while it lasts. */
  readonly tumble: Tumble | undefined;
  /** Physics movement: starts a tumble, as she faced (`yaw`). False with scripted movement: a bump only dazes her. */
  startTumble(yaw: number): boolean;
  /** Ends it: a puck again, standing. */
  endTumble(): void;
  dispose(): void;
}

export function createHen(scene: Scene, at: Vec3, movement: Movement = "scripted"): Hen {
  const mesh = MeshBuilder.CreateSphere("hen", { diameter: HEN_RADIUS * 2, segments: 8 }, scene);
  mesh.position.set(at.x, at.y + HEN_RADIUS + 0.01, at.z);
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: HEN_MASS, friction: SETTINGS.hen.friction, restitution: 0 }, scene);
  const body = aggregate.body;
  body.setCollisionCallbackEnabled(true);
  aggregate.shape.filterMembershipMask = COLLISION_GROUPS.mover;
  const contacts: Contact[] = [];
  const touched = body.getCollisionObservable().add((e) => {
    if (e.point) contacts.push({ body: e.collidedAgainst, point: { x: e.point.x, y: e.point.y, z: e.point.z } });
  });
  const cleared = scene.onBeforePhysicsObservable.add(() => {
    contacts.length = 0;
  });
  const moves = movement === "physics" ? physicsMoves(scene, body, mesh, contacts) : scriptedMoves(body, mesh);

  return {
    mesh,
    get grounded() {
      return moves.grounded;
    },
    velocity: moves.velocity,
    contacts,
    feet: () => ({ x: mesh.position.x, y: mesh.position.y - HEN_RADIUS, z: mesh.position.z }),
    walk: moves.walk,
    rise: moves.rise,
    knock: moves.knock,
    observe: moves.observe,
    get tumble() {
      return moves.tumble;
    },
    startTumble: (yaw) => moves.startTumble(yaw),
    endTumble: () => moves.endTumble(),
    dispose() {
      moves.endTumble();
      touched.remove();
      cleared.remove();
      aggregate.dispose();
      mesh.dispose();
    },
  };
}

/** Physics: a puck that walks by pushing against what's under it; standing on a vehicle carries her by that push. */
function physicsMoves(scene: Scene, body: PhysicsBody, mesh: Mesh, contacts: readonly Contact[]): Moves {
  const puck = createPuck(body, { mass: HEN_MASS, radius: HEN_RADIUS, grip: GROUND_ACCEL, airGrip: AIR_ACCEL, rollingDamping: SETTINGS.tumble.rollingDamping });
  let tumble: Tumble | undefined;
  let [tumbled, still] = [0, 0]; // ticks of the tumble, and of her lying still
  const endTumble = () => {
    if (!tumble) return;
    tumble.dispose();
    tumble = undefined;
    puck.lock();
  };
  return {
    get tumble() {
      return tumble;
    },
    startTumble(yaw) {
      tumble?.dispose();
      puck.free();
      tumble = createTumble(scene, body, mesh.position.clone(), Quaternion.RotationYawPitchRoll(yaw, 0, 0));
      [tumbled, still] = [0, 0];
      return true;
    },
    endTumble,
    get grounded() {
      return puck.grounded;
    },
    velocity: puck.velocity,
    walk: puck.walk,
    rise: puck.rise,
    knock: puck.knock,
    observe() {
      puck.observe(contacts, mesh.position.y); // what she touches decides, never the layout
      if (!tumble) return;
      const v = puck.velocity;
      const settled = settleStep(still, ++tumbled, Math.hypot(v.x, v.y, v.z), body.getAngularVelocity().length());
      still = settled.still;
      if (settled.done) endTumble();
    },
  };
}

/** Scripted: her velocity is set each tick; what she stands on comes from the layout, or a vehicle's `platform`. */
function scriptedMoves(body: PhysicsBody, mesh: Mesh): Moves {
  body.setAngularDamping(SETTINGS.hen.scriptedSpinDamping);
  const noTumble = { tumble: undefined, startTumble: () => false, endTumble: () => undefined };
  let grounded = true;
  let carry = STILL; // the velocity of what she last stood on
  const velocity = { x: 0, y: 0, z: 0 };
  const set = (x: number, y: number, z: number) => {
    body.setLinearVelocity(new Vector3(x, y, z));
    Object.assign(velocity, { x, y, z });
  };

  return {
    ...noTumble,
    get grounded() {
      return grounded;
    },
    velocity,
    walk(vx, vz) {
      const own = { x: velocity.x - carry.x, z: velocity.z - carry.z };
      const change = steer(own, { x: vx, z: vz }, grounded ? GROUND_ACCEL : AIR_ACCEL);
      if (change.x === 0 && change.z === 0) return;
      set(velocity.x + change.x, velocity.y, velocity.z + change.z);
    },
    rise(vy) {
      set(velocity.x, vy, velocity.z);
      if (vy > 0) grounded = false;
    },
    knock(v) {
      set(v.x, v.y, v.z);
      carry = STILL;
      grounded = false;
    },
    observe(groundAt, platform) {
      // Her own velocity going into the step, before contacts dragged her about: what she keeps onto something new.
      const own = { x: velocity.x - carry.x, z: velocity.z - carry.z };
      const v = body.getLinearVelocity();
      Object.assign(velocity, { x: v.x, y: v.y, z: v.z });
      const { x, y, z } = mesh.position;
      const feet = y - HEN_RADIUS;
      grounded = isGrounded(feet, groundAt(x, z, HEN_RADIUS * 0.6, feet + 0.15), v.y) || (!!platform && Math.abs(v.y) < 1.2);
      if (!grounded) return;
      const under = platform ?? STILL;
      if (under.x !== carry.x || under.z !== carry.z) set(under.x + own.x, velocity.y, under.z + own.z);
      carry = under;
    },
  };
}
