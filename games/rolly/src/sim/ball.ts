import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene, Vector3 } from "@babylonjs/core";
import type { Input } from "./input";
import { type Cell, type Level, cellAt, cellCenter } from "./level";
import { BALL_RADIUS, isGrounded } from "./rules";

/** Impulse per tick at full input on the ground; in the air the ball steers at AIR_CONTROL of that. */
export const PUSH = 0.1;
export const AIR_CONTROL = 0.35;
/** Above this horizontal speed, input can't push the ball any faster in that direction. */
export const MAX_SPEED = 6;
/** Gravity's pull, for tilt. Vertical gravity stays the physics engine's own. */
export const GRAVITY = 9.81;
/** Upward impulse of a jump: rises about 1.4 units, enough for one tier (1 unit) but not two. */
export const JUMP = 5.2;
/** A press this many ticks before landing still jumps on landing. */
const JUMP_BUFFER_TICKS = 8;
/** Ticks after a jump before the next one, so the take-off tick can't jump twice. */
const JUMP_COOLDOWN_TICKS = 12;

export interface Ball {
  mesh: Mesh;
  /** The last block the ball stood on: where it respawns. */
  readonly lastSafe: Cell;
  /** Before the physics step: roll and jump from this tick's input. */
  control(input: Input): void;
  /** After the physics step: note whether it's grounded and on which block. */
  observe(): void;
  /** Puts the ball back, still, on top of a block. Takes effect on the next physics step. */
  respawn(cell: Cell): void;
  /** Call after the physics step that followed a respawn. */
  settle(): void;
  dispose(): void;
}

/** `stepMs` is the sim tick, for turning tilt (an acceleration) into an impulse per tick. */
/** `groundAt` is the terrain's surface height at a point, rounded edges included (dec-qna9g6a). */
export function createBall(scene: Scene, level: Level, stepMs: number, groundAt: (x: number, z: number) => number): Ball {
  const mesh = MeshBuilder.CreateSphere("ball", { diameter: BALL_RADIUS * 2 }, scene);
  const placeOn = (cell: Cell) => {
    const { x, z } = cellCenter(level, cell);
    mesh.position.set(x, cell.height + BALL_RADIUS + 0.02, z);
  };
  placeOn(level.start);
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.SPHERE, { mass: 1, friction: 0.9 }, scene);
  const body = aggregate.body;
  body.setAngularDamping(0.6);

  let lastSafe = level.start;
  let grounded = true;
  let wasJumpHeld = false;
  let jumpBuffer = 0;
  let cooldown = 0;

  const tiltScale = (GRAVITY * stepMs) / 1000;
  /** Push from keys plus the pull of a tilted phone. Neither speeds the ball past MAX_SPEED in its direction. */
  const push = (input: Input) => {
    const scale = PUSH * (grounded ? 1 : AIR_CONTROL);
    const velocity = body.getLinearVelocity();
    const limit = (impulse: number, speed: number) => (impulse === 0 || Math.sign(impulse) * speed >= MAX_SPEED ? 0 : impulse);
    const ix = limit(input.x * scale + (input.tilt?.x ?? 0) * tiltScale, velocity.x);
    const iz = limit(input.z * scale + (input.tilt?.z ?? 0) * tiltScale, velocity.z);
    if (ix !== 0 || iz !== 0) body.applyImpulse(new Vector3(ix, 0, iz), mesh.position);
  };

  return {
    mesh,
    get lastSafe() {
      return lastSafe;
    },
    control(input) {
      if (input.jump && !wasJumpHeld) jumpBuffer = JUMP_BUFFER_TICKS;
      wasJumpHeld = input.jump;
      push(input);
      if (cooldown > 0) cooldown--;
      if (jumpBuffer > 0 && grounded && cooldown === 0) {
        body.applyImpulse(new Vector3(0, JUMP, 0), mesh.position);
        jumpBuffer = 0;
        cooldown = JUMP_COOLDOWN_TICKS;
        grounded = false;
      } else if (jumpBuffer > 0) {
        jumpBuffer--;
      }
    },
    observe() {
      const { x, y, z } = mesh.position;
      const cell = cellAt(level, x, z);
      grounded = cell !== undefined && isGrounded(y, groundAt(x, z));
      if (grounded && cell) lastSafe = cell;
    },
    respawn(cell) {
      body.setLinearVelocity(Vector3.Zero());
      body.setAngularVelocity(Vector3.Zero());
      placeOn(cell);
      body.disablePreStep = false; // copy the new position into the body on the next step
      jumpBuffer = 0;
      wasJumpHeld = true; // a held key must be released and pressed again to jump
    },
    settle() {
      body.disablePreStep = true;
    },
    dispose() {
      aggregate.dispose();
      mesh.dispose();
    },
  };
}
