import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { STORY_TURN, createDirector, pilot } from "../src/sim/director";
import { IDLE } from "../src/sim/input";
import type { Enclosure } from "../src/sim/layout";
import { type World, createWorld } from "../src/sim/world";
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
    let offHeading = 0;
    while (world.phase !== "released" && tick < 40_000) {
      tick = runTicks(
        1,
        (t) => {
          const input = director(t, world, story.quiet);
          if (!story.quiet && input !== IDLE) movedWhileTelling++;
          const walking = Math.hypot(input.x, input.z);
          if (walking > 0 && Math.abs(Math.sin(Math.atan2(input.x, input.z) - director.heading!)) > 1e-9) offHeading++;
          world.step(t, input);
        },
        undefined,
        tick,
      );
      story.update(world, 1000 / 60);
    }
    expect(world.phase).toBe("released");
    expect(movedWhileTelling).toBe(0); // he waits for every line
    expect(offHeading).toBe(0); // and only ever walks forward, the way he faces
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

describe("the pilot", () => {
  const at = (x: number, z: number) => ({ punch: { mesh: { position: { x, z } } } }) as unknown as World;

  it("turns on the spot towards a goal behind him, then walks forward, never sideways", () => {
    const p = pilot();
    const world = at(0, -10); // facing in: +z
    const back = { ...IDLE, z: -1 };
    expect(p.drive(world, { ...IDLE, z: 1 })).toEqual({ x: 0, z: 1, jump: false, groom: false });
    expect(p.heading).toBeCloseTo(0);
    const first = p.drive(world, back);
    expect(Math.hypot(first.x, first.z)).toBe(0); // turning in place
    expect(p.heading).toBeCloseTo(STORY_TURN / 60);
    let ticks = 1;
    let input = first;
    while (Math.hypot(input.x, input.z) === 0 && ticks < 200) {
      input = p.drive(world, back);
      ticks++;
    }
    expect(ticks).toBeGreaterThan(40); // most of half a turn, at the turn keys' rate
    expect(Math.sin(Math.atan2(input.x, input.z) - p.heading!)).toBeCloseTo(0);
    expect(p.drive(world, { ...IDLE, groom: true })).toEqual({ x: 0, z: 0, jump: false, groom: true }); // standing to groom
  });
});
