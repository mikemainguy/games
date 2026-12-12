import { type Input, IDLE } from "../src/sim/input";
import { groundAt } from "../src/sim/layout";
import { PUNCH_RADIUS } from "../src/sim/punch";
import { horizontalSpeed } from "../src/sim/rules";
import { TROOP_RADIUS } from "../src/sim/troop";
import type { World } from "../src/sim/world";

/** A scripted player for the whole run. Make a fresh one per run: players keep state. */
export type Player = (tick: number, world: World) => Input;

interface Goal {
  x: number;
  z: number;
  /** Feet height there. */
  y: number;
}

/** Walks towards a goal, jumping up each ledge on the way. Undefined once it's there. */
function walker() {
  let jumpHeld = false;
  return (world: World, goal: Goal, within: number): Input | undefined => {
    const p = world.punch.mesh.position;
    const feet = p.y - PUNCH_RADIUS;
    const d = Math.hypot(goal.x - p.x, goal.z - p.z);
    if (d <= within && Math.abs(goal.y - feet) < 0.5) {
      jumpHeld = false;
      return undefined;
    }
    const dir = { x: (goal.x - p.x) / d, z: (goal.z - p.z) / d };
    const ahead = groundAt(world.layout, p.x + dir.x * 0.9, p.z + dir.z * 0.9);
    const jump = world.punch.grounded && ahead > feet + 0.3 && !jumpHeld;
    jumpHeld = jump;
    return { x: dir.x, z: dir.z, jump, groom: false };
  };
}

/** Walks to the nearest shy monkey at full speed (nothing punishes rushing now), sits beside it and grooms it. */
export function befriendAll(): Player {
  const walk = walker();
  return (_tick, world) => {
    const p = world.punch.mesh.position;
    const shy = world.troop.filter((m) => !m.friend);
    if (shy.length === 0) return IDLE;
    const distanceTo = (m: World["troop"][number]) => Math.hypot(m.mesh.position.x - p.x, m.mesh.position.z - p.z);
    const target = shy.reduce((a, b) => (distanceTo(b) < distanceTo(a) ? b : a));
    const t = target.mesh.position;
    const step = walk(world, { x: t.x, z: t.z, y: t.y - TROOP_RADIUS }, 1);
    return step ?? { x: 0, z: 0, jump: false, groom: target.grounded || horizontalSpeed(world.punch.velocity) > 0.1 };
  };
}

/** Visits every memory spot in order, then stands still. */
export function visitMemories(): Player {
  const walk = walker();
  return (_tick, world) => {
    const next = world.layout.memories.find((m) => !world.remembered.has(m.id));
    return (next && walk(world, next, 0.6)) ?? IDLE;
  };
}

/** Befriends the whole troop, waits, then presses jump once to let the lantern go. */
export function wholeJourney(): Player {
  const befriend = befriendAll();
  return (tick, world) => {
    if (world.phase === "playing" || world.phase === "ready") return befriend(tick, world);
    return { ...IDLE, jump: world.canRelease && tick % 2 === 0 };
  };
}

/** Runs laps at full speed and never grooms anyone. */
export const runLaps = (): Player => (tick) => ({ x: Math.cos(tick / 50), z: Math.sin(tick / 50), jump: false, groom: false });

export const idle = (): Player => () => IDLE;

/**
 * Random input, every tick, for as long as it's given: walking, jumping, grooming and the lantern
 * press all at once or not at all. Seeded, so a failing run can be replayed.
 */
export function chaos(seed: number): Player {
  let state = seed >>> 0 || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
  return () => ({ x: next() * 2 - 1, z: next() * 2 - 1, jump: next() < 0.2, groom: next() < 0.4 });
}
