import { type Mesh, type PhysicsBody, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { type PartSpec, createRagdoll } from "@g/physics";
import { SETTINGS } from "../settings";

/**
 * A bump's tumble (physics movement, dec-8dwxyne): her body becomes a ball that rolls, and her wings, neck, head,
 * legs and tail hang off it as light parts on ball joints, flopping as she goes. The view turns her bones with
 * these parts (ragdollPose.ts). The ragdoll itself is @g/physics's, as Punch's plush is.
 */

export type LimbName = "neck" | "head" | "wingL" | "wingR" | "legL" | "legR" | "tail";

export interface LimbSpec extends PartSpec<LimbName> {
  /** The part it hangs from: her body (the ball) or another part. */
  from: LimbName | "body";
}

/** Her body: the ball's centre, standing. Everything is laid out round it. */
export const BODY = [0, 0.25, 0] as const;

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
export const STILL_SPEED = SETTINGS.tumble.stillSpeed;
export const STILL_SPIN = SETTINGS.tumble.stillSpin;
export const SETTLE_TICKS = SETTINGS.tumble.settleTicks;
/** However she lands, she's up within this many ticks (and never before MIN_TICKS). */
export const MAX_TICKS = SETTINGS.tumble.maxTicks;
export const MIN_TICKS = SETTINGS.tumble.minTicks;
/** Getting up: still dazed this long after, while the view stands her back up. */
export const GETUP_TICKS = SETTINGS.tumble.getUpTicks;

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

/** Hangs her parts off `ball` (centred at `centre`, turned by `turn`, as she faced), where they'd be standing. */
export function createTumble(scene: Scene, ball: PhysicsBody, centre: Vector3, turn: Quaternion): Tumble {
  const doll = createRagdoll(scene, LIMBS, {
    prefix: "mabel",
    origin: centre,
    rest: BODY,
    turn,
    anchors: { body: { body: ball, at: BODY } },
    visible: false, // her model is drawn over them
    friction: SETTINGS.tumble.limbFriction,
    linearDamping: SETTINGS.tumble.limbDamping.speed,
    angularDamping: SETTINGS.tumble.limbDamping.spin,
    velocity: ball.getLinearVelocity(),
  });
  const start = { body: (ball.transformNode.rotationQuaternion ?? Quaternion.Identity()).clone() } as Record<LimbName | "body", Quaternion>;
  for (const limb of LIMBS) start[limb.name] = turn.clone();
  return { limbs: doll.parts, start, dispose: doll.dispose };
}
