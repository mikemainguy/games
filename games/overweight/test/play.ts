import { createHeadlessScene, runTicks } from "@g/testing";
import type { RoomId } from "../src/sim/room";
import { type World, createWorld } from "../src/sim/world";

/** Plays the world from `room` with a scripted player for up to `ticks`, logging what happened. */
export async function play(seed: number, room: RoomId, player: (w: World) => import("../src/sim/input").Input, ticks: number, onTick?: (w: World, tick: number) => void) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed, room });
  const events: string[] = [];
  world.events.on("cleared", ({ id }) => events.push(`cleared:${id}`));
  world.events.on("wrapped", ({ id }) => events.push(`wrapped:${id}`));
  world.events.on("splashed", ({ id }) => events.push(`splashed:${id}`));
  world.events.on("rang", ({ verdict }) => events.push(`rang:${verdict}`));
  world.events.on("won", () => events.push("won"));
  world.events.on("lit", ({ id }) => events.push(`lit:${id}`));
  world.events.on("roomStarted", ({ id }) => events.push(`start:${id}`));
  runTicks(ticks, (tick) => {
    world.step(tick, player(world));
    onTick?.(world, tick);
  });
  const result = { events, phase: world.phase, seconds: world.seconds, wraps: world.wraps, index: world.index, elf: world.elf.mesh.position.asArray().map((v) => +v.toFixed(2)) };
  world.dispose();
  const left = scene.meshes.length;
  dispose();
  return { ...result, left };
}
