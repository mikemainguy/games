import { type Input, IDLE } from "./input";
import { groundAt } from "./layout";
import type { MemoryId } from "./layout";
import { PUNCH_RADIUS } from "./punch";
import { horizontalSpeed } from "./rules";
import { TROOP_RADIUS } from "./troop";
import type { World } from "./world";

/** Plays Punch for the length of a run, one tick at a time. Make a fresh one per run: it keeps state. */
export type Player = (tick: number, world: World) => Input;

interface Goal {
  x: number;
  z: number;
  /** Feet height there. */
  y: number;
}

/** Walks towards a goal at `speed` (0–1), jumping up each ledge on the way. Undefined once it's there. */
export function walker(speed = 1) {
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
    return { x: dir.x * speed, z: dir.z * speed, jump, groom: false };
  };
}

/** Walks to the nearest shy monkey, sits beside it and grooms it; idle once the whole troop are friends. */
export function befriender(speed = 1): Player {
  const walk = walker(speed);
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

/** How fast Punch walks in the story: unhurried. */
const STORY_PACE = 0.65;
/** How fast he turns, in radians a second: as fast as the turn keys turn him. */
export const STORY_TURN = 2.6;
/** Turned further than this from where he's going, he turns on the spot before walking on. */
const TURN_IN_PLACE = 0.5;
const STEP_S = 1 / 60;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Punch as he'd be walked with the turn keys: he turns towards where `want` goes, at most `STORY_TURN`
 * a second, and only ever walks forward, the way he faces. Never sideways, never backwards.
 */
export function pilot() {
  let heading: number | undefined;
  return {
    get heading() {
      return heading;
    },
    drive(world: World, want: Input): Input {
      const p = world.punch.mesh.position;
      heading ??= Math.atan2(-p.x, -p.z); // the day begins facing in, towards the mountain
      const length = Math.hypot(want.x, want.z);
      if (length === 0) return { ...want, x: 0, z: 0 };
      const off = wrap(Math.atan2(want.x, want.z) - heading);
      const turn = STORY_TURN * STEP_S;
      heading = wrap(heading + Math.max(-turn, Math.min(turn, off)));
      const left = Math.abs(wrap(Math.atan2(want.x, want.z) - heading));
      const speed = left > TURN_IN_PLACE ? 0 : length * Math.cos(left);
      return { x: Math.sin(heading) * speed, z: Math.cos(heading) * speed, jump: want.jump && speed > 0, groom: want.groom };
    },
  };
}
/** A walk to a spot that can't finish (out of reach) gives way after this many ticks of trying, so the story always goes on. */
export const BEAT_TICKS = 1800;

interface Beat {
  /** Done: the story moves to the next beat. */
  done(world: World): boolean;
  act: Player;
  /** Ticks of trying before it gives way; befriending always gets there, however long it takes. */
  patience: number;
}

/** A beat that walks Punch to a memory spot. */
const visit = (id: MemoryId): Beat => {
  const walk = walker(STORY_PACE);
  return {
    done: (world) => world.remembered.has(id) || !world.layout.memories.some((m) => m.id === id),
    act: (_tick, world) => walk(world, world.layout.memories.find((m) => m.id === id)!, 0.6) ?? IDLE,
    patience: BEAT_TICKS,
  };
};

/**
 * Punch's story, acted out (dec-xy9rrg6): the player only watches and clicks the lines on. Each beat waits
 * until the story has nothing left to say (`quiet`), so his life unfolds at the pace it's told:
 * II, alone in his quiet corner; III, reaching out, then the open ground where the world watched him;
 * IV, the troop befriended one by one; V, at dusk, the lantern.
 */
export type Director = ((tick: number, world: World, quiet: boolean) => Input) & {
  /** The way Punch faces (0 faces +z), once he has been driven. */
  readonly heading: number | undefined;
};

export function createDirector(): Director {
  const steer = pilot();
  const befriendNext = befriender(STORY_PACE);
  const goBack = walker(STORY_PACE);
  // From Chapter IV he sometimes walks on without his plush (`oranMama.ts`): then he goes back for it first.
  const befriend: Player = (tick, world) => {
    const plush = world.anchor;
    if (!plush.waiting) return befriendNext(tick, world);
    return goBack(world, { x: plush.at.x, y: plush.at.y - 0.085, z: plush.at.z }, 0.3) ?? IDLE;
  };
  const beats: Beat[] = [
    visit("rest"),
    { done: (w) => w.chapter >= 2, act: befriend, patience: Infinity }, // walks up to a monkey: the first approach
    visit("watched"),
    { done: (w) => w.phase !== "playing" && w.phase !== "ready", act: befriend, patience: Infinity },
  ];
  let beat = 0;
  let trying = 0;
  const direct = (tick: number, world: World, quiet: boolean): Input => {
    if (!quiet) return IDLE;
    while (beat < beats.length && (beats[beat]!.done(world) || trying >= beats[beat]!.patience)) {
      beat++;
      trying = 0;
    }
    const now = beats[beat];
    if (now) {
      trying++;
      return steer.drive(world, now.act(tick, world));
    }
    return { ...IDLE, jump: world.canRelease && tick % 2 === 0 }; // the lantern
  };
  return Object.defineProperty(direct, "heading", { get: () => steer.heading }) as Director;
}
