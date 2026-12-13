import type { Scene } from "@babylonjs/core";
import type { Input } from "./input";
import { type Monkey, createMonkey } from "./monkey";
import { type Vec2, WALK_SPEED } from "./rules";
import { slide } from "./space";

export const PUNCH_RADIUS = 0.3;
/** Take-off speed of a jump: rises about 1.6 m, enough for one tier of the mountain (1 m) but not two. */
export const JUMP_SPEED = 5.6;
/** A press this many ticks before landing still jumps on landing. */
const JUMP_BUFFER_TICKS = 8;
/** Ticks after a jump before the next one, so the take-off tick can't jump twice. */
const JUMP_COOLDOWN_TICKS = 12;

export interface Punch {
  readonly body: Monkey;
  /** Before the physics step: walk, sit to groom, or jump, from this tick's input; he slides along `walls` (`space.ts`). */
  control(input: Input, walls?: readonly Vec2[]): void;
  /** Before the physics step: stand still (before the day starts, and after it ends). */
  rest(): void;
}

export function createPunch(scene: Scene, start: Vec2): Punch {
  const body = createMonkey(scene, { name: "punch", radius: PUNCH_RADIUS, mass: 1, feet: { x: start.x, y: 0, z: start.z } });
  let wasJumpHeld = false;
  let jumpBuffer = 0;
  let cooldown = 0;

  return {
    body,
    control(input, walls = []) {
      if (input.jump && !wasJumpHeld) jumpBuffer = JUMP_BUFFER_TICKS;
      wasJumpHeld = input.jump;
      if (cooldown > 0) cooldown--;
      // Grooming means sitting down beside a friend-to-be: no walking, no jumping.
      if (input.groom) {
        body.walk(0, 0);
        jumpBuffer = 0;
        return;
      }
      const v = slide({ x: input.x * WALK_SPEED, z: input.z * WALK_SPEED }, walls);
      body.walk(v.x, v.z);
      if (jumpBuffer > 0 && body.grounded && cooldown === 0) {
        body.leap(body.velocity.x, JUMP_SPEED, body.velocity.z);
        jumpBuffer = 0;
        cooldown = JUMP_COOLDOWN_TICKS;
      } else if (jumpBuffer > 0) {
        jumpBuffer--;
      }
    },
    rest() {
      body.walk(0, 0);
    },
  };
}
