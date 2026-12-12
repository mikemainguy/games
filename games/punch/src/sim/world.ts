import type { Mesh, Scene } from "@babylonjs/core";
import { type EventBus, createEventBus, createStateMachine } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import { type Input, clampInput, isIdle } from "./input";
import { type Layout, type MemoryId, createLayout, groundAt } from "./layout";
import { type Punch, createPunch } from "./punch";
import { GATHER_TICKS, MEMORY_HEIGHT, MEMORY_RADIUS, type Vec3, horizontalDistance, ringSlot, storyProgress } from "./rules";
import { type Terrain, createTerrain } from "./terrain";
import { type TroopMonkey, createTroop, isFriend, speedFor } from "./troop";
import { applySocialRules } from "./social";

/**
 * ready: waiting for the first move. playing: the journey through the day. won: the whole troop is with
 * Punch, gathering round him. released: he has let his lantern go. There's no losing (dec-2wc4h9x).
 */
export type Phase = "ready" | "playing" | "won" | "released";

export interface WorldEvents {
  started: { tick: number };
  /** Punch came near this shy monkey for the first time. */
  approached: { tick: number; monkey: number; first: boolean };
  befriended: { tick: number; monkey: number; friends: number };
  remembered: { tick: number; memory: MemoryId };
  won: { tick: number };
  released: { tick: number };
}

export interface WorldOptions {
  seed: number;
}

/** What the view may read about a monkey. */
export interface MonkeyState {
  readonly mesh: Mesh;
  readonly velocity: Readonly<Vec3>;
  readonly grounded: boolean;
}

export interface TroopState extends MonkeyState {
  readonly home: Vec3;
  /** 0 to 1. */
  readonly trust: number;
  readonly friend: boolean;
}

export interface World {
  readonly punch: MonkeyState;
  readonly troop: readonly TroopState[];
  readonly terrain: Omit<Terrain, "dispose">;
  readonly layout: Layout;
  readonly phase: Phase;
  readonly friends: number;
  /** 0 (alone, morning) to 1 (the whole troop, dusk). */
  readonly progress: number;
  /** The memory spots Punch has found. */
  readonly remembered: ReadonlySet<MemoryId>;
  /** True once the troop has gathered after the win: a jump press lets the lantern go. */
  readonly canRelease: boolean;
  /** The monkey Punch groomed this tick, if any. */
  readonly grooming: number | undefined;
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. After the win the troop still moves, but Punch rests. */
  step(tick: number, input: Input): void;
  /** Removes this world's meshes and bodies from the scene, e.g. before a restart. */
  dispose(): void;
}

const stateOf = (punch: Punch): MonkeyState => ({
  mesh: punch.body.mesh,
  velocity: punch.body.velocity,
  get grounded() {
    return punch.body.grounded;
  },
});

const troopStateOf = (m: TroopMonkey): TroopState => ({
  mesh: m.body.mesh,
  velocity: m.body.velocity,
  home: m.home,
  get grounded() {
    return m.body.grounded;
  },
  get trust() {
    return m.trust;
  },
  get friend() {
    return isFriend(m);
  },
});

/** Builds the enclosure from the seed, with Punch at his start and each troop monkey at home. */
export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed }: WorldOptions): World {
  const layout = createLayout(seed);
  const terrain = createTerrain(scene, layout);
  const punch = createPunch(scene, layout.start);
  const troop = createTroop(scene, layout.homes);
  const ground = (x: number, z: number, pad = 0) => groundAt(layout, x, z, pad);

  const events = createEventBus<WorldEvents>();
  let currentTick = 0;
  let friends = 0;
  let approaches = 0;
  let grooming: number | undefined;
  let gathered = 0;
  let wasJumpHeld = true;
  const remembered = new Set<MemoryId>();
  const phase = createStateMachine<Phase, "start" | "win" | "release">({
    initial: "ready",
    transitions: { ready: { start: "playing" }, playing: { win: "won" }, won: { release: "released" }, released: {} },
    onTransition: ({ to }) => {
      if (to === "playing") events.emit("started", { tick: currentTick });
      else if (to === "won") events.emit("won", { tick: currentTick });
      else if (to === "released") events.emit("released", { tick: currentTick });
    },
  });

  /** Friends gather in a ring around Punch, on whatever ground is there; shy monkeys stay home. */
  const targetOf = (m: TroopMonkey, at: Vec3): Vec3 => {
    if (m.slot === undefined) return m.home;
    const offset = ringSlot(m.slot, troop.length);
    const x = at.x + offset.x;
    const z = at.z + offset.z;
    return { x, y: ground(x, z), z };
  };

  return {
    punch: stateOf(punch),
    troop: troop.map(troopStateOf),
    terrain,
    layout,
    events,
    get phase() {
      return phase.state;
    },
    get friends() {
      return friends;
    },
    get progress() {
      return storyProgress(friends, troop.length);
    },
    remembered,
    get canRelease() {
      return phase.state === "won" && gathered >= GATHER_TICKS;
    },
    get grooming() {
      return grooming;
    },
    step(tick, rawInput) {
      currentTick = tick;
      const input = clampInput(rawInput);
      if (phase.state === "ready" && !isIdle(input)) phase.send("start");
      if (phase.state === "playing") punch.control(input);
      else punch.rest();
      if (phase.state === "won") {
        gathered++;
        // A fresh press, once the troop has gathered: holding jump through the win doesn't count.
        if (gathered >= GATHER_TICKS && input.jump && !wasJumpHeld) phase.send("release");
      }
      wasJumpHeld = input.jump;
      const at = punch.body.feet();
      for (const m of troop) m.go(targetOf(m, at), speedFor(m));

      physics.step();

      punch.body.observe(ground);
      for (const m of troop) m.body.observe(ground);
      grooming = undefined;
      if (phase.state !== "playing") return;
      const social = applySocialRules(punch.body, troop, input.groom);
      grooming = social.grooming;
      for (const monkey of social.approached) events.emit("approached", { tick, monkey, first: approaches++ === 0 });
      const feet = punch.body.feet(); // after the physics step
      for (const memory of layout.memories) {
        if (remembered.has(memory.id) || Math.abs(feet.y - memory.y) > MEMORY_HEIGHT) continue;
        if (horizontalDistance(feet, memory) > MEMORY_RADIUS) continue;
        remembered.add(memory.id);
        events.emit("remembered", { tick, memory: memory.id });
      }
      if (social.befriended !== undefined) {
        troop[social.befriended]!.slot = friends++;
        events.emit("befriended", { tick, monkey: social.befriended, friends });
      }
      if (friends === troop.length) phase.send("win");
    },
    dispose() {
      punch.body.dispose();
      for (const m of troop) m.body.dispose();
      terrain.dispose();
    },
  };
}
