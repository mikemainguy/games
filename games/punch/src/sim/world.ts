import type { Scene } from "@babylonjs/core";
import { type EventBus, createEventBus, createStateMachine } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import type { AnchorPose, AnchorState } from "./anchor";
import { type ChapterIndex, memoryOpen } from "./chapters";
import { createJourney } from "./journey";
import { type Input, clampInput, isIdle } from "./input";
import { type Enclosure, type Layout, type MemoryId, createLayout, groundAt } from "./layout";
import { type OranMama, createOranMama } from "./oranMama";
import { createPunch } from "./punch";
import { foundMemories } from "./memories";
import { GATHER_TICKS, type Vec3, ringSlot, storyProgress } from "./rules";
export type { MonkeyState, TroopState } from "./states";
import { type Terrain, createTerrain } from "./terrain";
import { type MonkeyState, type TroopState, stateOf, troopStateOf } from "./states";
import { type TroopMonkey, createTroop, speedFor } from "./troop";
import { applySocialRules } from "./social";
import { personalSpace } from "./space";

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
  /** The story moved on to a new chapter (forward only). */
  chapter: { tick: number; chapter: ChapterIndex };
  /** From Chapter IV: the first time Punch walks on without his plush (he'll go back for it). */
  leftPlush: { tick: number };
  /** Punch changed how he holds his plush. */
  anchor: { tick: number; pose: AnchorPose };
}

export interface WorldOptions {
  seed: number;
  /** Punch's story (dec-xy9rrg6): memory spots open rung by rung, with their chapter. Off (free play): all open. */
  chapters?: boolean;
  /** 2: the real Monkey Mountain (dec-8jj0qe6), the game's; 1 (the default here), v1's round mountain, kept for tests. */
  enclosure?: Enclosure;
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
  /** Which of the five chapters of his life the day is in (dec-xy9rrg6); it only moves forward. */
  readonly chapter: ChapterIndex;
  /** The plush, his anchor: how he holds it, or where he set it down. */
  readonly anchor: AnchorState;
  /** The plush's ragdoll parts, for the view to draw over. */
  readonly plush: OranMama["doll"]["parts"];
  /** Where his model's right hand is, from his centre: the plush hangs from it (`OranMama.grip`). */
  grip: OranMama["grip"];
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. After the win the troop still moves, but Punch rests. */
  step(tick: number, input: Input): void;
  /** Removes this world's meshes and bodies from the scene, e.g. before a restart. */
  dispose(): void;
}

/** Builds the enclosure from the seed, with Punch at his start and each troop monkey at home. */
export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed, chapters = false, enclosure = 1 }: WorldOptions): World {
  const layout = createLayout(seed, enclosure);
  const terrain = createTerrain(scene, layout);
  const punch = createPunch(scene, layout.start);
  const troop = createTroop(scene, layout.homes);
  const ground = (x: number, z: number, pad = 0) => groundAt(layout, x, z, pad);
  const events = createEventBus<WorldEvents>();
  let currentTick = 0;
  let [friends, approaches] = [0, 0];
  let grooming: number | undefined;
  let gathered = 0;
  let wasJumpHeld = true;
  const remembered = new Set<MemoryId>();
  const journey = createJourney(events);
  const oranMama = createOranMama(scene, punch.body, seed, () => events.emit("leftPlush", { tick: currentTick }));
  const hold = () => {
    journey.hold(phase.state, grooming !== undefined, currentTick);
    oranMama.afterStep(journey.chapter, grooming !== undefined, phase.state === "won" || phase.state === "released");
  };
  const phase = createStateMachine<Phase, "start" | "win" | "release">({
    initial: "ready",
    transitions: { ready: { start: "playing" }, playing: { win: "won" }, won: { release: "released" }, released: {} },
    onTransition: ({ to }) => {
      events.emit(to === "playing" ? "started" : (to as "won" | "released"), { tick: currentTick });
      if (to === "playing") journey.reach("arrived", currentTick);
      else if (to === "won") journey.reach("wholeTroop", currentTick);
    },
  });
  /** Friends gather in a ring around Punch, on whatever ground is there; shy monkeys stay home. */
  const targetOf = (m: TroopMonkey, at: Vec3): Vec3 => {
    if (m.slot === undefined) return m.home;
    const offset = ringSlot(m.slot, troop.length);
    const [x, z] = [at.x + offset.x, at.z + offset.z];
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
    get chapter() {
      return journey.chapter;
    },
    get anchor() {
      return { held: oranMama.held, pose: journey.pose, at: oranMama.doll.at, waiting: oranMama.waiting };
    },
    plush: oranMama.doll.parts,
    grip: oranMama.grip,
    step(tick, rawInput) {
      currentTick = tick;
      const input = clampInput(rawInput);
      if (phase.state === "ready" && !isIdle(input)) phase.send("start");
      if (phase.state === "won") {
        gathered++;
        // A fresh press, once the troop has gathered: holding jump through the win doesn't count.
        if (gathered >= GATHER_TICKS && input.jump && !wasJumpHeld) phase.send("release");
      }
      wasJumpHeld = input.jump;
      const at = punch.body.feet();
      // The troop makes room for each other and Punch; the one he's grooming stays put; he slides past them.
      const room = personalSpace([punch.body, ...troop.map((m) => m.body)], grooming === undefined ? undefined : grooming + 1);
      if (phase.state === "playing") punch.control(input, room.walls[0]);
      else punch.rest();
      troop.forEach((m, i) => {
        const target = i === grooming ? m.body.feet() : targetOf(m, at); // being groomed, it sits where it is
        m.go(target, speedFor(m), { push: room.push[i + 1]!, walls: room.walls[i + 1]! });
      });

      oranMama.beforeStep(journey.pose);
      physics.step();

      punch.body.observe(ground);
      for (const m of troop) m.body.observe(ground);
      grooming = undefined;
      if (phase.state !== "playing") return hold();
      const social = applySocialRules(punch.body, troop, input.groom);
      grooming = social.grooming;
      hold();
      for (const monkey of social.approached) {
        events.emit("approached", { tick, monkey, first: approaches++ === 0 });
        journey.reach("approached", tick);
      }
      const feet = punch.body.feet(); // after the physics step
      for (const id of foundMemories(layout, feet, remembered, (m) => !chapters || memoryOpen(m, journey.chapter))) {
        remembered.add(id);
        events.emit("remembered", { tick, memory: id });
      }
      if (social.befriended !== undefined) {
        troop[social.befriended]!.slot = friends++;
        events.emit("befriended", { tick, monkey: social.befriended, friends });
        journey.reach("befriended", tick);
      }
      if (friends === troop.length) phase.send("win");
    },
    dispose() {
      oranMama.dispose();
      punch.body.dispose();
      for (const m of troop) m.body.dispose();
      terrain.dispose();
    },
  };
}
