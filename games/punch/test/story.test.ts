import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { MEMORY_IDS } from "../src/sim/layout";
import { createWorld } from "../src/sim/world";
import { MEMORIES, MOMENTS, createStory, friendMoment, readingMs } from "../src/view/story";
import { visitMemories, wholeJourney } from "./bots";

describe("story", () => {
  it("has a line for every memory spot, and every moment has a unique id", () => {
    expect(Object.keys(MEMORIES).sort()).toEqual([...MEMORY_IDS].sort());
    const ids = [...Object.values(MOMENTS), ...Object.values(MEMORIES)].map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("marks the first friend and the last before the whole troop", () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => friendMoment(n, 6)?.id)).toEqual(["first-friend", "another-friend", "another-friend", "another-friend", "finding-place", undefined]);
  });

  it("gives longer lines longer to read", () => {
    expect(readingMs("a long line of narration")).toBeGreaterThan(readingMs("short"));
  });

  it("tells the whole journey in order, one line at a time, fading in and out", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const story = createStory(world);
    const bot = wholeJourney();
    const shown: string[] = [];
    let tick = 0;
    story.update(world, 0);
    expect(story.current?.id).toBe("waking");
    expect(story.opacity).toBe(0);
    story.update(world, 250);
    expect(story.opacity).toBeCloseTo(0.5);
    while (world.phase !== "released" && tick < 9000) {
      tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
      story.update(world, 1000 / 60);
      if (story.current && shown.at(-1) !== story.current.id) shown.push(story.current.id);
    }
    // Let the queue empty: every line is told, none is skipped.
    for (let i = 0; i < 60; i++) story.update(world, 1000);
    expect(world.phase).toBe("released");
    expect(story.current).toBeUndefined();
    expect(story.opacity).toBe(0);
    const told = story.told;
    expect(told.slice(0, 2)).toEqual(["waking", "watching"]);
    for (const id of ["approach", "grooming", "first-friend", "finding-place", "whole-troop", "lantern"]) expect(told).toContain(id);
    expect(told.filter((id) => id === "another-friend")).toHaveLength(3);
    expect(told.indexOf("approach")).toBeLessThan(told.indexOf("grooming"));
    expect(told.indexOf("first-friend")).toBeLessThan(told.indexOf("finding-place"));
    expect(told.at(-1)).toBe("lantern");
    expect(shown[0]).toBe("waking");
    story.dispose();
    world.dispose();
    dispose();
  });

  it("tells each memory once when Punch finds it, and waits for Punch to move before the day goes on", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 2 });
    const story = createStory(world);
    story.update(world, 20000);
    expect(story.told).toEqual(["waking"]); // the day hasn't started yet
    const bot = visitMemories();
    let tick = 0;
    while (world.remembered.size < MEMORY_IDS.length && tick < 6000) {
      tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
      story.update(world, 1000 / 60);
    }
    for (let i = 0; i < 120; i++) story.update(world, 1000);
    for (const id of MEMORY_IDS) expect(story.told.filter((t) => t === MEMORIES[id].id)).toHaveLength(1);
    story.dispose();
    world.dispose();
    dispose();
  });
});
