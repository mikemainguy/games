import { createHeadlessScene, poseOf, runTicks } from "@g/testing";
import { expect } from "vitest";
import { type Phase, type World, createWorld } from "../src/sim/world";
import type { Player } from "./bots";

export interface PlayResult {
  phase: Phase;
  events: string[];
  friends: number;
  played: number;
  trust: number[];
  start: ReturnType<typeof poseOf>;
  end: ReturnType<typeof poseOf>;
}

/** Builds a world from the seed, plays `ticks` ticks with the player, and returns what can be observed. */
export async function play(
  seed: number,
  player: Player,
  { ticks = 6000, dayTicks, until }: { ticks?: number; dayTicks?: number; until?: (world: World) => boolean } = {},
): Promise<PlayResult> {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed, dayTicks });
  const events: string[] = [];
  world.events.on("started", ({ tick }) => events.push(`started@${tick}`));
  world.events.on("startled", ({ monkey }) => events.push(`startled:${monkey}`));
  world.events.on("befriended", ({ monkey }) => events.push(`befriended:${monkey}`));
  world.events.on("won", ({ played }) => events.push(`won:${played}`));
  world.events.on("lost", ({ friends }) => events.push(`lost:${friends}`));
  const bodies = () => [world.punch.mesh, ...world.troop.map((m) => m.mesh)];
  const start = poseOf(bodies());
  let tick = 0;
  while (tick < ticks && !until?.(world)) tick = runTicks(1, (t) => world.step(t, player(t, world)), undefined, tick);
  const result: PlayResult = {
    phase: world.phase,
    events,
    friends: world.friends,
    played: world.played,
    trust: world.troop.map((m) => m.trust),
    start,
    end: poseOf(bodies()),
  };
  world.dispose();
  expect(scene.meshes).toHaveLength(0);
  dispose();
  return result;
}
