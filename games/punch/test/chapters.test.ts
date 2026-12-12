import { describe, expect, it } from "vitest";
import { anchorPose } from "../src/sim/anchor";
import { type ChapterIndex, CHAPTERS, NO_MILESTONES, advanceChapter, chapterReached } from "../src/sim/chapters";
import { befriendAll, chaos, wholeJourney } from "./bots";
import { play } from "./play";

describe("chapters (pure)", () => {
  it("reaches the furthest chapter its milestones open", () => {
    expect(CHAPTERS).toHaveLength(5);
    expect(chapterReached(NO_MILESTONES)).toBe(0);
    expect(chapterReached({ ...NO_MILESTONES, approached: true })).toBe(1);
    expect(chapterReached({ ...NO_MILESTONES, approached: true, befriended: true })).toBe(2);
    expect(chapterReached({ ...NO_MILESTONES, wholeTroop: true })).toBe(3); // a later milestone never waits on an earlier one
    expect(chapterReached({ approached: true, befriended: true, wholeTroop: true, released: true })).toBe(4);
  });

  it("only ever moves forward", () => {
    const all = [0, 1, 2, 3, 4] as ChapterIndex[];
    for (const current of all) {
      for (const reached of all) expect(advanceChapter(current, reached)).toBe(Math.max(current, reached));
    }
  });

  it("holds the plush in a hug, under one arm to groom, and in his lap from dusk on", () => {
    expect(anchorPose("ready", false)).toBe("hug");
    expect(anchorPose("playing", false)).toBe("hug");
    expect(anchorPose("playing", true)).toBe("one-arm");
    expect(anchorPose("won", true)).toBe("lap");
    expect(anchorPose("released", false)).toBe("lap");
  });
});

describe("the day's chapters (sim)", () => {
  it.each([1, 2, 3, 4])("moves through all five chapters in order, each once, with the plush held throughout (seed %i)", async (seed) => {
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

  it("keeps the anchor's pose steady while Punch just walks", async () => {
    const run = await play(2, befriendAll(), { ticks: 200 });
    expect(run.anchors.every((pose) => pose === "one-arm" || pose === "hug")).toBe(true);
  });
});
