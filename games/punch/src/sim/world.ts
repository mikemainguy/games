import type { Mesh, Scene } from "@babylonjs/core";
import { type EventBus, createEventBus, createStateMachine } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import { type Input, clampInput, isIdle } from "./input";
import { type Layout, createLayout, groundAt } from "./layout";
import { type Punch, createPunch } from "./punch";
import { DAY_TICKS, type Vec3, ringSlot } from "./rules";
import { type Terrain, createTerrain } from "./terrain";
import { type TroopMonkey, createTroop, isFriend, speedFor } from "./troop";
import { applySocialRules } from "./social";

/** ready: waiting for the first move, the day hasn't begun. playing: the sun is moving. won: the whole troop are friends. lost: the sun set. */
export type Phase = "ready" | "playing" | "won" | "lost";

export interface WorldEvents {
  started: { tick: number };
  startled: { tick: number; monkey: number };
  befriended: { tick: number; monkey: number; friends: number };
  won: { tick: number; played: number };
  lost: { tick: number; friends: number };
}

export interface WorldOptions {
  seed: number;
  /** How long the day lasts; defaults to DAY_TICKS. Tests pass shorter days. */
  dayTicks?: number;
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
  /** Ticks of daylight used so far. */
  readonly played: number;
  readonly dayTicks: number;
  /** The monkey Punch groomed this tick, if any. */
  readonly grooming: number | undefined;
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. After the day ends the troop still moves, but Punch rests. */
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
export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed, dayTicks = DAY_TICKS }: WorldOptions): World {
  const layout = createLayout(seed);
  const terrain = createTerrain(scene, layout);
  const punch = createPunch(scene, layout.start);
  const troop = createTroop(scene, layout.homes);
  const ground = (x: number, z: number, pad = 0) => groundAt(layout, x, z, pad);

  const events = createEventBus<WorldEvents>();
  let currentTick = 0;
  let played = 0;
  let friends = 0;
  let grooming: number | undefined;
  const phase = createStateMachine<Phase, "start" | "win" | "sunset">({
    initial: "ready",
    transitions: { ready: { start: "playing" }, playing: { win: "won", sunset: "lost" }, won: {}, lost: {} },
    onTransition: ({ to }) => {
      if (to === "playing") events.emit("started", { tick: currentTick });
      else if (to === "won") events.emit("won", { tick: currentTick, played });
      else events.emit("lost", { tick: currentTick, friends });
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
    get played() {
      return played;
    },
    dayTicks,
    get grooming() {
      return grooming;
    },
    step(tick, rawInput) {
      currentTick = tick;
      const input = clampInput(rawInput);
      if (phase.state === "ready" && !isIdle(input)) phase.send("start");
      if (phase.state === "playing") {
        played++;
        punch.control(input);
      } else {
        punch.rest();
      }
      const at = punch.body.feet();
      for (const m of troop) m.go(targetOf(m, at), speedFor(m));

      physics.step();

      punch.body.observe(ground);
      for (const m of troop) m.body.observe(ground);
      grooming = undefined;
      if (phase.state !== "playing") return;
      const social = applySocialRules(punch.body, troop, input.groom);
      grooming = social.grooming;
      for (const monkey of social.startled) events.emit("startled", { tick, monkey });
      if (social.befriended !== undefined) {
        troop[social.befriended]!.slot = friends++;
        events.emit("befriended", { tick, monkey: social.befriended, friends });
      }
      if (friends === troop.length) phase.send("win");
      else if (played >= dayTicks) phase.send("sunset");
    },
    dispose() {
      punch.body.dispose();
      for (const m of troop) m.body.dispose();
      terrain.dispose();
    },
  };
}
