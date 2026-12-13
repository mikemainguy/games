import type { Scene } from "@babylonjs/core";
import { type Monkey, createMonkey } from "./monkey";
import { type Vec2, type Vec3, horizontalDistance, horizontalSpeed, seekVelocity } from "./rules";
import { slide } from "./space";

export const TROOP_RADIUS = 0.4;
/** Shy monkeys amble home; friends hurry a little faster than Punch walks, so they keep up. */
const HOME_SPEED = 1.5;
export const FOLLOW_SPEED = 4.2;
/** A monkey jumps up a ledge towards its target when it's this close and the target is this much higher. */
const CLIMB_REACH = 2.6;
const CLIMB_HEIGHT = 0.45;
const CLIMB_SPEED = 6;
/** Trying to walk but barely moving for this many ticks: it's against a ledge, so it jumps. */
const STUCK_TICKS = 30;
const JUMP_COOLDOWN_TICKS = 30;

export interface TroopMonkey {
  readonly body: Monkey;
  /** Where it lives: the top of its rock. */
  readonly home: Vec3;
  /** 0 to 1: how much it trusts Punch. */
  trust: number;
  /** Its place in the ring around Punch, once it's a friend. */
  slot: number | undefined;
  /** Punch has come near it at least once: the story has noticed him reaching out to it. */
  noticed: boolean;
  /** Before the physics step: walk towards a target at up to a speed, jumping up ledges on the way. */
  readonly go: Legs;
}

/** `room`: a steer out of the others' way, and the bodies it mustn't walk into (`space.ts`). */
export type Legs = (target: Vec3, maxSpeed: number, room?: { push: Vec2; walls: readonly Vec2[] }) => void;

export const isFriend = (m: TroopMonkey) => m.slot !== undefined;

export function createTroop(scene: Scene, homes: readonly Vec3[]): TroopMonkey[] {
  return homes.map((home, i) => {
    const body = createMonkey(scene, { name: `monkey-${i}`, radius: TROOP_RADIUS, mass: 2, feet: home });
    return { body, home, trust: 0, slot: undefined, noticed: false, go: createLegs(body) };
  });
}

/** Shy monkeys go home; friends go to their place beside Punch. */
export const speedFor = (m: TroopMonkey) => (isFriend(m) ? FOLLOW_SPEED : HOME_SPEED);

/** One monkey's legs: walks it towards a target and decides when it jumps up a ledge. */
export function createLegs(monkey: Monkey): Legs {
  let stuck = 0;
  let cooldown = 0;
  return (target: Vec3, maxSpeed: number, room = { push: { x: 0, z: 0 }, walls: [] }) => {
    const feet = monkey.feet();
    const want = slide(seekVelocity(feet, target, maxSpeed), room.walls);
    monkey.walk(want.x + room.push.x, want.z + room.push.z);
    if (cooldown > 0) cooldown--;
    const trying = horizontalSpeed(want) > 1;
    stuck = trying && horizontalSpeed(monkey.velocity) < 0.4 ? stuck + 1 : 0;
    const distance = horizontalDistance(feet, target);
    const climb = target.y - feet.y > CLIMB_HEIGHT && distance < CLIMB_REACH;
    if (!monkey.grounded || cooldown > 0 || !(climb || stuck > STUCK_TICKS)) return;
    const toward = Math.max(1.6, Math.min(2.6, distance * 1.1)) / Math.max(distance, 1e-6);
    monkey.leap((target.x - feet.x) * toward, CLIMB_SPEED, (target.z - feet.z) * toward);
    cooldown = JUMP_COOLDOWN_TICKS;
    stuck = 0;
  };
}
