import { type Mesh, MeshBuilder, PhysicsAggregate, type PhysicsBody, PhysicsShapeType, Quaternion, type Scene } from "@babylonjs/core";
import { COLLISION_GROUPS, createPuck } from "@g/physics";
import type { Vec3 } from "./layout";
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
   * After the physics step: read her velocity and whether she stands on something, from what she touched (never
   * the layout). Her walking pushes against what's under her, so a vehicle carries her by that push.
   */
  observe(): void;
  /** Her tumble after a bump (a rolling ball, her parts flopping), while it lasts. */
  readonly tumble: Tumble | undefined;
  /** Starts a tumble, as she faced (`yaw`). */
  startTumble(yaw: number): void;
  /** Ends it: a puck again, standing. */
  endTumble(): void;
  dispose(): void;
}

export function createHen(scene: Scene, at: Vec3): Hen {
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
  const moves = physicsMoves(scene, body, mesh, contacts);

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

/** A puck (@g/physics) that walks by pushing against what's under it; standing on a vehicle carries her by that push. */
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
