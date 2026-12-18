import { describe, expect, it } from "vitest";
import { type Task, each, face, go, grab, script, take, toss, until, wait } from "./bot";
import { play } from "./play";

/** Waits for the ramp to come down at this end. */
const flipped = (): Task => until((w) => w.room.beams[0]!.angle > 0.3, 9000);
/** Carries the named sticks into the hearth and sets each down there. */
const toTheHearth = (names: string[]) => each(names, (name) => [take(name), go(-3.6, -0.9), go(-4.2, -0.9), face(-1, 0), grab(), wait(40), go(-3.4, -0.9)]);
/** Carries the named loads to the ramp's low end, once it's down, and sets each in the bin there. */
const toTheBin = (names: string[]) => each(names, (name, i) => [take(name), flipped(), go(-3.3 - i * 0.45, -1.6), go(-3.3 - i * 0.45, -0.7), wait(15), toss(0, 1), wait(40), go(-3.0, -0.9)]);
/** Walks under the ramp's high part round to its foot, then up it, across to the loft and out. */
const climb = () => [go(-1.0, -0.9), go(-1.0, 3.1), go(-4.9, 3.1), go(-4.9, 2.0), go(-3.8, 2.0, { jump: true }), go(4.0, 2.0), go(5.0, 2.0, { jump: true }), go(5.0, 4.5)];

/** Takes the match; lights the fire; puts both presents in the low end's bin once the ice has melted enough; climbs. */
const lightTheFire = () => [go(-4.2, -2.4), take("match"), ...toTheHearth(["stick 1", "stick 2", "stick 3"])];
export const wrappingSolver = () => script(...lightTheFire(), ...toTheBin(["present 1", "present 2"]), ...climb());

describe("the Wrapping Room, played", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])("is cleared by a scripted elf, by the fire, before the clock runs out (seed %i)", async (seed) => {
    const r = await play(seed, "wrapping", wrappingSolver(), 9000);
    expect(r.events.slice(0, 2)).toEqual(["lit:wrapping", "cleared:wrapping"]);
  });

  it("never brings the ramp round in the cold, before the clock runs out", async () => {
    let angle = 0;
    const r = await play(1, "wrapping", script(until(() => false, 9000)), 9000, (w) => {
      if (w.room.id === "wrapping") angle = w.room.beams[0]!.angle;
    });
    expect(r.events).toEqual(["wrapped:wrapping"]);
    expect(angle).toBeLessThan(-0.3);
  });

  it("tips back under an elf who climbs it with nothing in the low end's bin, even once the ice is gone", async () => {
    let tipped = false;
    const iceGone = until((w) => w.room.loads.find((l) => l.kind === "ice")!.gone, 9000);
    const r = await play(1, "wrapping", script(...lightTheFire(), iceGone, ...climb()), 9000, (w) => {
      if (w.room.id === "wrapping" && w.room.beams[0]!.angle < 0) tipped ||= w.room.loads.find((l) => l.kind === "ice")!.gone;
    });
    expect(tipped).toBe(true);
    expect(r.events).not.toContain("cleared:wrapping");
  });

  it("won't light with two sticks in the hearth, nor with three and no match", async () => {
    const two = await play(1, "wrapping", script(go(-4.2, -2.4), take("match"), ...toTheHearth(["stick 2", "stick 1"]), go(-3.6, -0.9), wait(120)), 2400);
    expect(two.events).not.toContain("lit:wrapping");
    const noMatch = await play(1, "wrapping", script(...toTheHearth(["stick 1", "stick 2", "stick 3"]), go(-3.6, -0.9), wait(120)), 3000);
    expect(noMatch.events).not.toContain("lit:wrapping");
  });
});
