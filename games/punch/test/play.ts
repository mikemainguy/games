import { createHeadlessScene, poseOf, runTicks } from "@g/testing";
import { expect } from "vitest";
import type { Enclosure } from "../src/sim/layout";
import { type Phase, type World, createWorld } from "../src/sim/world";
import type { Player } from "./bots";
import { LEAVING_CHAPTER } from "../src/sim/oranMama";

export interface PlayResult {
  phase: Phase;
  events: string[];
  friends: number;
  trust: number[];
  /** Each chapter change, in order (forward only), and each change in how Punch holds his plush. */
  chapters: number[];
  anchors: string[];
  /** Ticks on which the chapter was lower than on the tick before (should never happen). */
  backwards: number;
  /** Ticks on which the plush wasn't in his hand when it must be: before Chapter IV, and at dusk. */
  unheld: number;
  /** Ticks on which it was set down (allowed from Chapter IV), and on which he'd walked on without it. */
  setDown: number;
  leftBehind: number;
  /** Ticks on which any monkey's trust fell: it never should (pri-jg82kvj). */
  trustDrops: number;
  start: ReturnType<typeof poseOf>;
  end: ReturnType<typeof poseOf>;
}

/** Builds a world from the seed, plays `ticks` ticks with the player, and returns what can be observed. */
export async function play(
  seed: number,
  player: Player,
  { ticks = 6000, until, chapters: chaptersOn = false, enclosure = 1 }: { ticks?: number; until?: (world: World) => boolean; chapters?: boolean; enclosure?: Enclosure } = {},
): Promise<PlayResult> {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed, chapters: chaptersOn, enclosure });
  const events: string[] = [];
  world.events.on("started", ({ tick }) => events.push(`started@${tick}`));
  world.events.on("approached", ({ monkey, first }) => events.push(`approached:${monkey}${first ? ":first" : ""}`));
  world.events.on("befriended", ({ monkey }) => events.push(`befriended:${monkey}`));
  world.events.on("remembered", ({ memory }) => events.push(`remembered:${memory}`));
  world.events.on("won", () => events.push("won"));
  world.events.on("released", () => events.push("released"));
  const chapters: number[] = [];
  const anchors: string[] = [];
  world.events.on("chapter", ({ chapter }) => chapters.push(chapter));
  world.events.on("anchor", ({ pose }) => anchors.push(pose));
  let backwards = 0;
  let [unheld, setDown, leftBehind] = [0, 0, 0];
  let trustDrops = 0;
  const bodies = () => [world.punch.mesh, ...world.troop.map((m) => m.mesh)];
  const start = poseOf(bodies());
  let tick = 0;
  while (tick < ticks && !until?.(world)) {
    const chapter = world.chapter;
    const wasDusk = world.phase === "won" || world.phase === "released"; // it comes back the tick after the win
    const trust = world.troop.map((m) => m.trust);
    tick = runTicks(1, (t) => world.step(t, player(t, world)), undefined, tick);
    if (world.chapter < chapter) backwards++;
    if (!world.anchor.held && (world.chapter < LEAVING_CHAPTER || wasDusk)) unheld++;
    if (!world.anchor.held) setDown++;
    if (world.anchor.waiting) leftBehind++;
    if (world.troop.some((m, i) => m.trust < trust[i]!)) trustDrops++;
  }
  const result: PlayResult = {
    phase: world.phase,
    events,
    friends: world.friends,
    trust: world.troop.map((m) => m.trust),
    chapters,
    anchors,
    backwards,
    unheld,
    setDown,
    leftBehind,
    trustDrops,
    start,
    end: poseOf(bodies()),
  };
  world.dispose();
  expect(scene.meshes).toHaveLength(0);
  dispose();
  return result;
}
