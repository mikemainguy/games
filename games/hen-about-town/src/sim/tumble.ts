import { BallAndSocketConstraint, type Mesh, MeshBuilder, PhysicsAggregate, type PhysicsBody, PhysicsShapeType, Quaternion, type Scene, Vector3 } from "@babylonjs/core";

/**
 * A bump's tumble (physics movement, dec-8dwxyne): her body becomes a ball that rolls, and her wings, neck, head,
 * legs and tail hang off it as light parts on ball joints, flopping as she goes. The view turns her bones with
 * these parts (ragdollPose.ts). Like Punch's plush (games/punch/src/sim/ragdoll.ts): both move to @g/physics
 * once they share a shape.
 */

/** Collision groups: the town's boxes and the ground; things that move (Mabel, vehicles); her flopping parts. */
export const TERRAIN_GROUP = 0x1;
export const MOVER_GROUP = 0x2;
export const LIMB_GROUP = 0x4;

type V3 = [number, number, number];

export type LimbName = "neck" | "head" | "wingL" | "wingR" | "legL" | "legR" | "tail";

export interface LimbSpec {
  name: LimbName;
  /** The part it hangs from: her body (the ball) or another part. */
  from: LimbName | "body";
  shape: "sphere" | "capsule";
  /** Sphere: its radius. Capsule: its radius and full length (along y). */
  radius: number;
  length?: number;
  mass: number;
  /** Its centre standing (feet at y = 0, facing +z), and where it's jointed to `from`. */
  at: V3;
  joint: V3;
}

/** Her body: the ball's centre, standing. Everything is laid out round it. */
export const BODY: V3 = [0, 0.25, 0];

/** Mabel's parts: about her 0.55 m, light against her 2 kg body, so they flop rather than steer her. */
export const LIMBS: readonly LimbSpec[] = [
  { name: "neck", from: "body", shape: "capsule", radius: 0.03, length: 0.14, mass: 0.06, at: [0, 0.38, 0.09], joint: [0, 0.32, 0.08] },
  { name: "head", from: "neck", shape: "sphere", radius: 0.05, mass: 0.06, at: [0, 0.48, 0.12], joint: [0, 0.45, 0.11] },
  { name: "wingL", from: "body", shape: "capsule", radius: 0.025, length: 0.16, mass: 0.04, at: [0.12, 0.27, -0.02], joint: [0.1, 0.33, 0.04] },
  { name: "wingR", from: "body", shape: "capsule", radius: 0.025, length: 0.16, mass: 0.04, at: [-0.12, 0.27, -0.02], joint: [-0.1, 0.33, 0.04] },
  { name: "legL", from: "body", shape: "capsule", radius: 0.02, length: 0.16, mass: 0.04, at: [0.05, 0.09, 0], joint: [0.05, 0.17, 0] },
  { name: "legR", from: "body", shape: "capsule", radius: 0.02, length: 0.16, mass: 0.04, at: [-0.05, 0.09, 0], joint: [-0.05, 0.17, 0] },
  { name: "tail", from: "body", shape: "sphere", radius: 0.04, mass: 0.03, at: [0, 0.33, -0.17], joint: [0, 0.3, -0.13] },
];

/** Still: slower than this (m/s) and turning slower than this (rad/s), for SETTLE_TICKS in a row, she gets up. */
export const STILL_SPEED = 0.25;
export const STILL_SPIN = 0.8;
export const SETTLE_TICKS = 20;
/** However she lands, she's up within this many ticks (and never before MIN_TICKS). */
export const MAX_TICKS = 300;
export const MIN_TICKS = 30;
/** Getting up: still dazed this long after, while the view stands her back up. */
export const GETUP_TICKS = 30;

export const isStill = (speed: number, spin: number) => speed < STILL_SPEED && spin < STILL_SPIN;

/** Counts still ticks: returns the new count, and whether she's done tumbling. */
export function settleStep(still: number, ticks: number, speed: number, spin: number) {
  const next = isStill(speed, spin) ? still + 1 : 0;
  return { still: next, done: ticks >= MAX_TICKS || (ticks >= MIN_TICKS && next >= SETTLE_TICKS) };
}

export interface Tumble {
  /** Each part's mesh (the physics moves it) and its rotation when the tumble began. */
  readonly limbs: Readonly<Record<LimbName, Mesh>>;
  readonly start: Readonly<Record<LimbName | "body", Quaternion>>;
  dispose(): void;
}

const v = ([x, y, z]: V3) => new Vector3(x, y, z);
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Hangs her parts off `ball` (centred at `centre`, turned by `turn`, as she faced), where they'd be standing. */
export function createTumble(scene: Scene, ball: PhysicsBody, centre: Vector3, turn: Quaternion): Tumble {
  const place = (p: V3) => centre.add(v(sub(p, BODY)).applyRotationQuaternion(turn));
  const limbs = {} as Record<LimbName, Mesh>;
  const bodies: Partial<Record<LimbName | "body", PhysicsBody>> = { body: ball };
  const centres: Partial<Record<LimbName | "body", V3>> = { body: BODY };
  const aggregates: PhysicsAggregate[] = [];
  const joints: BallAndSocketConstraint[] = [];
  for (const limb of LIMBS) {
    const mesh =
      limb.shape === "sphere"
        ? MeshBuilder.CreateSphere(`mabel-${limb.name}`, { diameter: limb.radius * 2, segments: 6 }, scene)
        : MeshBuilder.CreateCapsule(`mabel-${limb.name}`, { radius: limb.radius, height: limb.length!, tessellation: 6 }, scene);
    mesh.isVisible = false;
    mesh.position.copyFrom(place(limb.at));
    mesh.rotationQuaternion = turn.clone();
    const type = limb.shape === "sphere" ? PhysicsShapeType.SPHERE : PhysicsShapeType.CAPSULE;
    const aggregate = new PhysicsAggregate(mesh, type, { mass: limb.mass, friction: 0.8, restitution: 0 }, scene);
    aggregate.shape.filterMembershipMask = LIMB_GROUP;
    aggregate.shape.filterCollideMask = TERRAIN_GROUP; // the ground and the town; never her own body or the traffic
    aggregate.body.setLinearDamping(0.4);
    aggregate.body.setAngularDamping(3);
    aggregate.body.setLinearVelocity(ball.getLinearVelocity());
    const from = bodies[limb.from]!;
    const pivot = (of: V3) => v(sub(limb.joint, of)).applyRotationQuaternion(turn);
    const joint = new BallAndSocketConstraint(pivot(centres[limb.from]!), pivot(limb.at), Vector3.Up(), Vector3.Up(), scene);
    from.addConstraint(aggregate.body, joint);
    [limbs[limb.name], bodies[limb.name], centres[limb.name]] = [mesh, aggregate.body, limb.at];
    aggregates.push(aggregate);
    joints.push(joint);
  }
  const start = { body: (ball.transformNode.rotationQuaternion ?? Quaternion.Identity()).clone() } as Record<LimbName | "body", Quaternion>;
  for (const limb of LIMBS) start[limb.name] = turn.clone();
  return {
    limbs,
    start,
    dispose() {
      for (const j of joints) j.dispose();
      for (const a of aggregates) a.dispose();
      for (const m of Object.values(limbs)) m.dispose();
    },
  };
}
