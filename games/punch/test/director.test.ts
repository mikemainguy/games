import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createDirector } from "../src/sim/director";
import { IDLE } from "../src/sim/input";
import type { Enclosure } from "../src/sim/layout";
import { createWorld } from "../src/sim/world";
import { CHAPTER_LINES, createStory } from "../src/view/story";

describe("Punch's story, acted out", () => {
  it.each([
    [1, 1],
    [2, 1],
    [3, 2],
  ] as [number, Enclosure][])("plays itself from the opening to the lantern, at the pace it's told (seed %i, enclosure %i)", async (seed, enclosure) => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed, chapters: true, enclosure });
    const story = createStory(world);
    const director = createDirector();
    const chapters: number[] = [];
    world.events.on("chapter", ({ chapter }) => chapters.push(chapter));
    let tick = 0;
    let movedWhileTelling = 0;
    while (world.phase !== "released" && tick < 40_000) {
      tick = runTicks(
        1,
        (t) => {
          const input = director(t, world, story.quiet);
          if (!story.quiet && input !== IDLE) movedWhileTelling++;
          world.step(t, input);
        },
        undefined,
        tick,
      );
      story.update(world, 1000 / 60);
    }
    expect(world.phase).toBe("released");
    expect(movedWhileTelling).toBe(0); // he waits for every line
    expect(chapters).toEqual([1, 2, 3, 4]);
    expect(world.remembered.has("rest")).toBe(true); // II: alone in his quiet corner
    expect(world.remembered.has("watched")).toBe(true); // III: where the world watched him
    for (const lines of Object.values(CHAPTER_LINES)) for (const m of lines) expect(story.told).toContain(m.id);
    story.dispose();
    world.dispose();
    dispose();
  });

  it("moves on from a beat it can't finish, so the story never stalls", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1, chapters: true });
    (world.layout.memories as unknown as { x: number }[]).forEach((m) => (m.x += 500)); // every spot out of reach
    const director = createDirector();
    let tick = 0;
    while (world.chapter < 3 && tick < 9000) tick = runTicks(1, (t) => world.step(t, director(t, world, true)), undefined, tick);
    expect(world.chapter).toBe(3); // past both walks to spots it couldn't reach, to the first friend
    world.dispose();
    dispose();
  });
});
