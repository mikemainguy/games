import { describe, expect, it } from "vitest";
import { each, go, script, take, toss, until, wait } from "./bot";
import { play } from "./play";

const board = () => [go(0.6, -0.4), go(0.6, 0.55, { jump: true }), go(0.6, 1.3, { jump: true })];

/** Climbs onto the lift, throws the light crates off the front, tosses the two heaviest into the bucket, rides up and walks out. */
export const liftSolver = () =>
  script(
    ...board(),
    ...each(["4 kg crate", "7 kg crate", "10 kg crate"], (name) => [take(name), go(0.8, 1.45), toss(0, -1), wait(30)]),
    ...each(["19 kg crate", "14 kg crate"], (name) => [take(name), go(-0.3, 1.9), wait(20), toss(-1, 0), wait(60)]),
    until((w) => w.room.sliders[0]!.travel > 1.3, 900),
    go(1.6, 1.9), go(2.7, 1.9, { jump: true }),
    go(3.6, 2.5),
    go(3.6, 4.5),
  );

describe("the Chimney Lift, played", () => {
  it.each([1, 2, 6])("is cleared by a scripted elf, whichever order the crates sit in (seed %i)", async (seed) => {
    const r = await play(seed, "lift", liftSolver(), 1500);
    expect(r.events).toContain("cleared:lift");
  });
});
