import { assertDeterministic, createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { CLEARED_TICKS, SPLASH_TICKS, WRAP_TICKS } from "../src/sim/rules";
import { createWorld } from "../src/sim/world";
import { go, script } from "./bot";
import { play } from "./play";
import { liftSolver } from "./liftPlay.test";
import { weighSolver } from "./weighPlay.test";

describe("the clock and the wrapping machine", () => {
  it("wraps an idle elf when the clock runs out, then starts the room again with a full clock", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const wrapped: string[] = [];
    world.events.on("wrapped", ({ id }) => wrapped.push(id));
    const clock = world.room.seconds;
    runTicks(clock * 60 - 1, (t) => world.step(t, IDLE));
    expect(world.phase).toBe("playing");
    expect(world.secondsLeft).toBeLessThan(0.1);
    world.step(0, IDLE);
    expect(world.phase).toBe("wrapped");
    expect(wrapped).toEqual(["lift"]);
    expect(world.wraps).toBe(1);
    // Input is ignored while wrapped; then the room is rebuilt.
    runTicks(WRAP_TICKS, (t) => world.step(t, { x: 1, z: 0, jump: true, grab: true }));
    expect(world.phase).toBe("playing");
    expect(world.room.id).toBe("lift");
    expect(world.secondsLeft).toBe(clock);
    expect(world.elf.mesh.position.x).toBeCloseTo(world.room.spawn.x, 1);
    world.dispose();
    dispose();
  });

  it("starts the room again on R, without counting a wrap", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    runTicks(300, (t) => world.step(t, { x: 1, z: 0, jump: false, grab: false }));
    expect(world.secondsLeft).toBeLessThan(world.room.seconds - 4);
    world.restartRoom();
    expect(world.secondsLeft).toBe(world.room.seconds);
    expect(world.wraps).toBe(0);
    expect(world.elf.mesh.position.x).toBeCloseTo(world.room.spawn.x, 1);
    world.dispose();
    dispose();
  });
});

describe("the cocoa", () => {
  it("splashes an elf who walks off the mezzanine into the vat, and starts the room again", async () => {
    const solver = script(go(-2.4, -2.7), go(-0.6, -2.7), go(-0.6, 1.0, { jump: true }), go(1.0, 1.9), go(2.5, 1.9));
    const r = await play(1, "cocoa", solver, 600 + SPLASH_TICKS);
    expect(r.events).toEqual(["splashed:cocoa", "start:cocoa"]);
    expect(r.phase).toBe("playing");
  });
});

describe("a shift", () => {
  it("goes on to the next room once one's cleared", async () => {
    const r = await play(1, "lift", liftSolver(), 3000 + CLEARED_TICKS);
    expect(r.events).toEqual(["cleared:lift", "start:wrapping"]);
    expect(r.index).toBe(1);
  });

  it("is won at the weigh station, with the time played", async () => {
    const r = await play(1, "weigh", weighSolver([22, 18, 12]), 3000);
    expect(r.phase).toBe("won");
    expect(r.seconds).toBeGreaterThan(10);
    expect(r.wraps).toBe(0);
  });

  it("plays the same way every time with the same seed", async () => {
    await assertDeterministic(
      async (seed) => {
        const r = await play(seed, "lift", liftSolver(), 900);
        expect(r.elf).not.toEqual([-2.4, 0.35, -1.6]);
        return r;
      },
      { seed: 3 },
    );
  });
});
