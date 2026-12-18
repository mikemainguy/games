import { describe, expect, it } from "vitest";
import { each, go, grab, repeat, script, take, toss, until, wait } from "./bot";
import { play } from "./play";

const board = () => [go(0.6, -0.9), go(0.6, -0.05, { jump: true }), go(0.6, 0.55, { jump: true }), go(0.6, 1.3, { jump: true })];
const offTheLift = () => [go(0.6, 0.55), go(0.6, -0.05), go(0.6, -0.9)];

/** Tosses a crate it holds into the lift's bucket from the deck's left edge, again if it misses. */
const intoTheLiftBucket = (name: string) =>
  repeat(
    (w) => w.room.loads.find((l) => l.name === name)!.node.position.x < -0.95,
    () => [take(name), go(-0.3, 1.9), wait(20), toss(-1, 0), wait(60)],
    3,
  );

/**
 * Climbs onto the lift and throws the three light crates off; lifts the 19 kg crate out of the key's bucket, so the
 * key comes down, and pockets the key; carries the 19 up onto the lift and into its bucket, then the 14; rides up
 * and unlocks the hatch.
 */
export const liftSolver = () =>
  script(
    ...board(),
    ...each(["4 kg crate", "7 kg crate", "10 kg crate"], (name) => [take(name), go(0.8, 1.45), toss(0, -1), wait(30)]),
    ...offTheLift(),
    // Out of the key's bucket, and set down: an elf carries one thing at a time.
    take("19 kg crate"),
    go(-3.4, -0.6),
    grab(),
    wait(30),
    until((w) => w.room.loads.find((l) => l.kind === "key")!.node.position.y < 1.6, 300),
    take("hatch key"),
    take("19 kg crate"),
    ...board(),
    intoTheLiftBucket("19 kg crate"),
    intoTheLiftBucket("14 kg crate"),
    until((w) => w.room.sliders[0]!.travel > 1.3, 900),
    go(1.6, 1.9),
    go(2.7, 1.9, { jump: true }),
    go(3.6, 2.5),
    until((w) => !w.room.lock?.locked, 60),
    go(3.6, 4.5),
  );

describe("the Chimney Lift, played", () => {
  it.each([1, 2, 6])("is cleared by a scripted elf, key and all, whichever order the crates sit in (seed %i)", async (seed) => {
    const r = await play(seed, "lift", liftSolver(), 3000);
    expect(r.events).toContain("cleared:lift");
  });
});
