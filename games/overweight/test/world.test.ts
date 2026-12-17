import { type Input, IDLE } from "../src/sim/input";
import { type Phase, createWorld } from "../src/sim/world";
import { assertDeterministic, createHeadlessScene, poseOf, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";

/** A scripted player for the whole run. Make a fresh one per run: players may keep state. */
type Player = (tick: number, at: { ball: { x: number; z: number }; pad: { x: number; z: number } }) => Input;

/**
 * Steers toward the pad: aims for a speed proportional to the distance left
 * and pushes against the current velocity, so it slows down on arrival.
 */
function steerToPad(): Player {
  let last: { x: number; z: number } | undefined;
  const axis = (to: number, at: number, prev: number) => {
    const velocity = (at - prev) * 60; // units per second at 60 ticks/s
    const wanted = Math.max(-3, Math.min(3, (to - at) * 1.5));
    return Math.max(-1, Math.min(1, (wanted - velocity) * 0.5));
  };
  return (_tick, { ball, pad }) => {
    const prev = last ?? ball;
    last = { x: ball.x, z: ball.z };
    return { x: axis(pad.x, ball.x, prev.x), z: axis(pad.z, ball.z, prev.z) };
  };
}
const holdLeft = (): Player => () => ({ x: -1, z: 0 });
const idle = (): Player => () => IDLE;

async function play(seed: number, player: Player, ticks = 600) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed });
  const events: string[] = [];
  world.events.on("won", ({ tick }) => events.push(`won@${tick}`));
  world.events.on("lost", ({ tick }) => events.push(`lost@${tick}`));
  const start = poseOf([world.ball]);
  runTicks(ticks, (tick) => world.step(tick, player(tick, { ball: world.ball.position, pad: world.pad.position })));
  const result = { phase: world.phase as Phase, events, start, end: poseOf([world.ball]), pad: world.pad.position.asArray() };
  world.dispose();
  expect(scene.meshes).toHaveLength(0);
  dispose();
  return result;
}

describe("Roll to the Pad", () => {
  it.each([1, 2, 3, 4, 5])("is won by steering onto the pad (seed %i)", async (seed) => {
    const { phase, events } = await play(seed, steerToPad());
    expect(phase).toBe("won");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatch(/^won@\d+$/);
  });

  it("is lost by rolling off the edge, and stays lost", async () => {
    const { phase, events } = await play(1, holdLeft());
    expect(phase).toBe("lost");
    expect(events).toEqual([expect.stringMatching(/^lost@\d+$/)]);
  });

  it("does nothing while the player is idle", async () => {
    const { phase, start, end } = await play(1, idle(), 120);
    expect(phase).toBe("playing");
    expect(end[0]!.position[0]).toBeCloseTo(start[0]!.position[0]!, 5);
  });

  it("places the level from the seed", async () => {
    const a = await play(1, idle(), 1);
    const b = await play(2, idle(), 1);
    expect(a.pad).not.toEqual(b.pad);
  });

  it("is deterministic", async () => {
    await assertDeterministic(
      async (seed) => {
        const result = await play(seed, steerToPad(), 240);
        expect(result.end).not.toEqual(result.start);
        return result;
      },
      { seed: 7, otherSeed: 8 },
    );
  });
});
