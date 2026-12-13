import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { MEMORY_IDS } from "../src/sim/layout";
import { createWorld } from "../src/sim/world";
import { CHAPTER_LINES, MEMORIES, MOMENTS, createStory, friendMoment, readingMs } from "../src/view/story";
import { visitMemories, wholeJourney } from "./bots";

describe("story", () => {
  it("has a line for every memory spot, and every moment has a unique id", () => {
    expect(Object.keys(MEMORIES).sort()).toEqual([...MEMORY_IDS].sort());
    const ids = [...Object.values(MOMENTS), ...Object.values(MEMORIES), ...Object.values(CHAPTER_LINES).flat()].map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("tells every chapter of his life, and never how he died", () => {
    for (const lines of Object.values(CHAPTER_LINES)) expect(lines.length).toBeGreaterThan(0);
    const all = Object.values(CHAPTER_LINES).flat().map((m) => m.text.toLowerCase()).join(" ");
    expect(all).not.toMatch(/balantid|parasit|infection|disease/);
  });

  it("marks the first friend and the last before the whole troop", () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => friendMoment(n, 6)?.id)).toEqual(["first-friend", "another-friend", "another-friend", "another-friend", "finding-place", undefined]);
  });

  it("gives longer lines longer to read", () => {
    expect(readingMs("a long line of narration")).toBeGreaterThan(readingMs("short"));
  });

  it("tells the opening before the day begins, then his whole life in order, one line at a time", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1, chapters: true });
    const story = createStory(world);
    const bot = wholeJourney();
    let tick = 0;
    story.update(world, 0);
    expect(story.current?.id).toBe("born");
    expect(story.opening).toBe(true);
    expect(story.opacity).toBe(0);
    story.update(world, 250);
    expect(story.opacity).toBeCloseTo(0.5);
    for (let i = 0; i < 60 && story.opening; i++) story.update(world, 1000); // the opening is told with the day still waiting
    expect(story.told).toEqual(CHAPTER_LINES[0].map((m) => m.id));
    expect(world.phase).toBe("ready");
    while (world.phase !== "released" && tick < 9000) {
      tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
      story.update(world, 1000 / 60);
    }
    for (let i = 0; i < 120; i++) story.update(world, 1000); // let the queue empty: every line is told, none is skipped
    expect(world.phase).toBe("released");
    expect(story.current).toBeUndefined();
    expect(story.opacity).toBe(0);
    const told = story.told;
    for (const lines of Object.values(CHAPTER_LINES)) for (const m of lines) expect(told).toContain(m.id);
    for (const id of ["approach", "grooming", "first-friend", "finding-place", "whole-troop", "lantern"]) expect(told).toContain(id);
    const at = (id: string) => told.indexOf(id);
    expect(at("determined")).toBeLessThan(at("monkey-mountain"));
    expect(at("monkey-mountain")).toBeLessThan(at("viral"));
    expect(at("approach")).toBeLessThan(at("viral")); // reaching out opens Chapter III
    expect(at("first-friend")).toBeLessThan(at("strong")); // and the first friend, Chapter IV
    expect(at("whole-troop")).toBeLessThan(at("farewell"));
    expect(at("first-friend")).toBeLessThan(at("finding-place"));
    expect(told.filter((id) => id === "another-friend")).toHaveLength(3);
    expect(told.at(-1)).toBe("lantern");
    story.dispose();
    world.dispose();
    dispose();
  });

  it("moves on a line at a click, is quiet once all is told, and in free play tells only the memories and the lantern", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const story = createStory(world);
    story.update(world, 0);
    expect(story.quiet).toBe(false);
    for (const line of CHAPTER_LINES[0]) {
      expect(story.current?.id).toBe(line.id);
      story.advance();
    }
    expect(story.opening).toBe(false);
    expect(story.quiet).toBe(true);
    story.advance(); // nothing showing: nothing to do
    expect(story.told).toEqual(CHAPTER_LINES[0].map((m) => m.id));
    story.dispose();
    const free = createStory(world, "free");
    expect(free.opening).toBe(false);
    const bot = wholeJourney();
    let tick = 0;
    while (world.phase !== "released" && tick < 9000) {
      tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
      free.update(world, 1000 / 60);
    }
    for (let i = 0; i < 120; i++) free.update(world, 1000);
    const lines = new Set([...Object.values(MEMORIES).map((m) => m.id), MOMENTS.lantern.id]);
    expect(free.told.every((id) => lines.has(id))).toBe(true);
    expect(free.told).toContain("lantern");
    free.dispose();
    world.dispose();
    dispose();
  });

  it("tells each memory once when Punch finds it", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 2 });
    const story = createStory(world, "free");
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
