import { describe, expect, it } from "vitest";
import { anchorPose } from "../src/sim/anchor";
import { type ChapterIndex, CHAPTERS, MEMORY_CHAPTER, NO_MILESTONES, advanceChapter, chapterReached, memoryOpen } from "../src/sim/chapters";
import { MEMORY_IDS } from "../src/sim/layout";
import { type Player, befriendAll, chaos, visitMemories, wholeJourney } from "./bots";
import { play } from "./play";

describe("chapters (pure)", () => {
  it("climbs like a ladder: each chapter needs the one before it", () => {
    expect(CHAPTERS).toHaveLength(5);
    expect(chapterReached(NO_MILESTONES)).toBe(0);
    expect(chapterReached({ ...NO_MILESTONES, arrived: true })).toBe(1);
    expect(chapterReached({ ...NO_MILESTONES, arrived: true, approached: true })).toBe(2);
    expect(chapterReached({ ...NO_MILESTONES, approached: true })).toBe(0); // out of turn: it waits for its rung
    expect(chapterReached({ ...NO_MILESTONES, arrived: true, approached: true, wholeTroop: true })).toBe(2);
    expect(chapterReached({ arrived: true, approached: true, befriended: true, wholeTroop: true })).toBe(4);
  });

  it("opens each memory spot with its chapter, and keeps it open after", () => {
    expect(memoryOpen("rest", 0)).toBe(false); // the opening: he isn't on the mountain yet
    expect(memoryOpen("rest", 1)).toBe(true);
    expect(memoryOpen("watched", 1)).toBe(false);
    expect(memoryOpen("watched", 2)).toBe(true);
    expect(memoryOpen("lookout", 2)).toBe(false);
    expect(memoryOpen("lookout", 3)).toBe(true);
    for (const id of MEMORY_IDS) expect(memoryOpen(id, 4)).toBe(true);
    expect(Object.keys(MEMORY_CHAPTER).sort()).toEqual([...MEMORY_IDS].sort());
  });

  it("only ever moves forward", () => {
    const all = [0, 1, 2, 3, 4] as ChapterIndex[];
    for (const current of all) {
      for (const reached of all) expect(advanceChapter(current, reached)).toBe(Math.max(current, reached));
    }
  });

  it("holds the plush in a hug, under one arm to groom, and in his lap from dusk on", () => {
    expect(anchorPose("ready", false)).toBe("hand");
    expect(anchorPose("playing", false)).toBe("hand");
    expect(anchorPose("playing", true)).toBe("one-arm");
    expect(anchorPose("won", true)).toBe("lap");
    expect(anchorPose("released", false)).toBe("lap");
  });
});

describe("the day's chapters (sim)", () => {
  it.each([1, 2, 3, 4])("moves through all five chapters in order, each once; the plush is set down only from Chapter IV, and in his lap at dusk (seed %i)", async (seed) => {
    const run = await play(seed, wholeJourney(), { until: (w) => w.phase === "released" });
    expect(run.phase).toBe("released");
    expect(run.chapters).toEqual([1, 2, 3, 4]);
    expect(run.backwards).toBe(0);
    expect(run.unheld).toBe(0);
    expect(run.anchors).toContain("one-arm"); // tucked under one arm to groom
    expect(run.anchors.at(-1)).toBe("lap"); // and in his lap at dusk
  });

  it.each([5, 6, 7])("can't be pushed backward, failed or reset by any input: 20,000 ticks of chaos (seed %i)", async (seed) => {
    const run = await play(seed, chaos(seed), { ticks: 20_000 });
    expect(run.backwards).toBe(0);
    expect(run.unheld).toBe(0);
    expect(run.trustDrops).toBe(0);
    expect(run.phase).not.toBe("ready"); // guard: the chaos really played
    expect([...run.chapters].sort()).toEqual(run.chapters); // every change was forward
  });

  it("with chapters on, a memory spot from a later chapter waits for it; once there, every spot can be found", async () => {
    const early = await play(2, visitMemories(), { ticks: 2500, chapters: true }); // the mountain top first: a chapter IV spot
    expect(early.events.some((e) => e === "remembered:lookout")).toBe(false);
    const off = await play(2, visitMemories(), { ticks: 2500 }); // v1, without the switch: found at once
    expect(off.events).toContain("remembered:lookout");

    const befriend = befriendAll();
    const visit = visitMemories();
    const oneFriendThenWander: Player = (t, w) => (w.friends === 0 ? befriend(t, w) : visit(t, w));
    const later = await play(2, oneFriendThenWander, { ticks: 8000, chapters: true, until: (w) => w.remembered.size === MEMORY_IDS.length });
    expect(later.events.filter((e) => e.startsWith("remembered")).sort()).toEqual(MEMORY_IDS.map((id) => `remembered:${id}`).sort());
  });

  it("keeps the anchor's pose steady while Punch just walks", async () => {
    const run = await play(2, befriendAll(), { ticks: 200 });
    expect(run.anchors.every((pose) => pose === "one-arm" || pose === "hand")).toBe(true);
  });
});
