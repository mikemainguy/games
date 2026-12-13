import { type Player, befriender, walker } from "../src/sim/director";
import { IDLE } from "../src/sim/input";

export type { Player };

/** Walks to the nearest shy monkey at full speed (nothing punishes rushing now), sits beside it and grooms it. */
export const befriendAll = (): Player => befriender();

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
