import { describe, expect, it } from "vitest";
import { each, go, repeat, script, take, toss, until, wait } from "./bot";
import { play } from "./play";

const board = () => [go(0.6, -0.4), go(0.6, 0.55, { jump: true }), go(0.6, 1.3, { jump: true })];
const offTheLift = () => [go(0.6, 0.55), go(0.6, -0.4)];

/**
 * Climbs onto the lift and carries the three light crates (21 kg) over to the key's bucket; takes the key once it
 * comes down; then tosses the two heavy ones (33 kg) into the lift's bucket, rides up and unlocks the hatch.
 */
export const liftSolver = () =>
  script(
    ...each(["4 kg crate", "7 kg crate", "10 kg crate"], (name) => [
      ...board(),
      take(name),
      ...offTheLift(),
      go(-2.8, -0.6),
      go(-3.6, -0.6, { jump: true }),
      wait(10),
      toss(-1, 0),
      wait(90),
      // If it bounced out onto the step, throw it again.
      repeat(
        (w) => w.room.loads.find((l) => l.name === name)!.node.position.x < -3.95,
        () => [take(name), go(-3.6, -0.6, { jump: true }), wait(10), toss(-1, 0), wait(30)],
        3,
      ),
      go(-2.8, -0.6),
    ]),
    go(-3.0, -1.8),
    until((w) => w.room.loads.find((l) => l.kind === "key")!.node.position.y < 1.5, 300),
    take("hatch key"),
    ...board(),
    ...each(["19 kg crate", "14 kg crate"], (name) => [
      repeat(
        (w) => w.room.loads.find((l) => l.name === name)!.node.position.x < -0.95,
        () => [take(name), go(-0.3, 1.9), wait(20), toss(-1, 0), wait(60)],
        3,
      ),
    ]),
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
