import { type PhysicsBody, Quaternion, Vector3 } from "@babylonjs/core";

/**
 * Physics movement for a character (dec-e6m02rm): a "puck" that can't roll, moves only by impulses,
 * and stands on whatever its contacts say is under it. Walking pushes against what's underfoot, as feet do, up
 * to its grip; so a moving floor (a vehicle, a lift) carries it by the same push, with no rule for riding, and
 * landing on one skids until the grip catches up. Freed, it rolls as a ball (a tumble), and locked again it
 * stands upright. Nothing here knows what the character is: Hen About Town's Mabel was the first (dec-e6m02rm).
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** The change that takes a horizontal velocity `current` towards `target`, at most `maxChange` long. */
export function steer(current: { x: number; z: number }, target: { x: number; z: number }, maxChange: number) {
  const [dx, dz] = [target.x - current.x, target.z - current.z];
  const length = Math.hypot(dx, dz);
  if (length <= maxChange) return { x: dx, z: dz };
  return { x: (dx / length) * maxChange, z: (dz / length) * maxChange };
}

/** A contact this far below the centre (a fraction of the radius) is under its feet. */
export const UNDERFOOT = 0.5;
/** Standing on something: no faster than this (m/s) up or down relative to it. */
export const STILL_VERTICAL = 1.2;
/** Freed to roll, it slows as a feathery ball would: its spin (and, a quarter as much, its speed) damped this much per second. */
export const ROLLING_DAMPING = 2;

/** Is a contact at height `y` under its feet, its centre at `centre`? */
export const underfoot = (y: number, centre: number, radius: number) => y <= centre - radius * UNDERFOOT;

export interface Touch<B> {
  body: B;
  point: Vec3;
}

/** What it stands on, if anything: the first body touching it underfoot. */
export function footingOf<B>(contacts: readonly Touch<B>[], centre: number, radius: number): B | undefined {
  return contacts.find((c) => underfoot(c.point.y, centre, radius))?.body;
}

/** The change of velocity (m/s) a push makes this tick: towards `target`, relative to `ground`, at most `grip`. */
export function pushFor(velocity: Vec3, ground: Vec3, target: { x: number; z: number }, grip: number) {
  return steer({ x: velocity.x - ground.x, z: velocity.z - ground.z }, target, grip);
}

export interface PuckOptions {
  mass: number;
  radius: number;
  /** How much its walking velocity can change per tick (m/s), standing and in the air. */
  grip: number;
  airGrip: number;
  /** Freed to roll, its rolling resistance: ROLLING_DAMPING unless given. */
  rollingDamping?: number;
}

export interface Puck {
  readonly grounded: boolean;
  /** As of the last physics step, plus this tick's pushes. */
  readonly velocity: Readonly<Vec3>;
  /** The velocity of what it last stood on: walking is relative to it, in the air too (a jump keeps it). */
  readonly ground: Readonly<Vec3>;
  /** Before the step: push towards walking at (vx, vz) over the ground. */
  walk(vx: number, vz: number): void;
  /** Before the step: an impulse to make its vertical speed `vy` (a jump, or a cap on a fall). */
  rise(vy: number): void;
  /** Before the step: an impulse to make its whole velocity `v`. */
  knock(v: Vec3): void;
  /** After the step: what it stands on, from its contacts. */
  observe(contacts: readonly Touch<PhysicsBody>[], centre: number): void;
  /** Lets it turn: a ball that rolls, spinning as it rolls at its velocity now. */
  free(): void;
  /** A puck again: it stops turning and stands upright, through the next step. */
  lock(): void;
}

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };

/** Makes `body` (dynamic) a puck: its rotation locked, its movement left to impulses. */
export function createPuck(body: PhysicsBody, { mass, radius, grip, airGrip, rollingDamping = ROLLING_DAMPING }: PuckOptions): Puck {
  const locked = () => {
    body.setMassProperties({ mass, inertia: Vector3.Zero() }); // zero inertia: it can't turn, so it slides, never rolls
    body.setAngularVelocity(Vector3.Zero());
  };
  locked();
  let righting = false; // standing it upright: the node's rotation goes to the body through one step
  let grounded = false;
  let ground = ZERO;
  const velocity = { x: 0, y: 0, z: 0 };
  const impulse = (dx: number, dy: number, dz: number) => {
    if (dx === 0 && dy === 0 && dz === 0) return;
    body.applyImpulse(new Vector3(dx * mass, dy * mass, dz * mass), body.transformNode.getAbsolutePosition());
    Object.assign(velocity, { x: velocity.x + dx, y: velocity.y + dy, z: velocity.z + dz });
  };
  return {
    get grounded() {
      return grounded;
    },
    velocity,
    get ground() {
      return ground;
    },
    walk(vx, vz) {
      const change = pushFor(velocity, ground, { x: vx, z: vz }, grounded ? grip : airGrip);
      impulse(change.x, 0, change.z);
    },
    rise(vy) {
      impulse(0, vy - velocity.y, 0);
      if (vy > 0) grounded = false;
    },
    knock(v) {
      impulse(v.x - velocity.x, v.y - velocity.y, v.z - velocity.z);
      [grounded, ground] = [false, ZERO];
    },
    observe(contacts, centre) {
      if (righting) [righting, body.disablePreStep] = [false, true];
      const v = body.getLinearVelocity();
      Object.assign(velocity, { x: v.x, y: v.y, z: v.z });
      const under = footingOf(contacts, centre, radius);
      const g = under?.getLinearVelocity();
      grounded = !!g && Math.abs(v.y - g.y) < STILL_VERTICAL;
      if (grounded) ground = { x: g!.x, y: g!.y, z: g!.z };
    },
    free() {
      body.setMassProperties({ mass }); // its shape's own inertia
      body.setAngularDamping(rollingDamping); // a ball rolls on for ever on flat ground: this is its rolling resistance
      body.setLinearDamping(rollingDamping / 4);
      // Rolling the way it's going: spin about the axis across its path, at the speed a ball of its radius rolls.
      body.setAngularVelocity(new Vector3(velocity.z / radius, 0, -velocity.x / radius));
    },
    lock() {
      locked();
      body.setAngularDamping(0);
      body.setLinearDamping(0);
      const node = body.transformNode;
      node.rotationQuaternion = Quaternion.Identity();
      node.computeWorldMatrix(true);
      body.disablePreStep = false; // the next step takes the node's (upright) pose
      righting = true;
    },
  };
}
