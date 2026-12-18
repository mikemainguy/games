import { describe, expect, it } from "vitest";
import { each, face, go, grab, script, take, until, wait } from "./bot";
import { play } from "./play";

/** Unloads the presents from the door's pan; takes the match off its stool; sets the three sticks down in the hearth (the fire lights with the last); waits for the melt and walks out. */
const unload = () => each(["present 2", "present 1"], (name) => [go(1.1, 1.3), go(1.1, 2.2), take(name), go(0.6, 1.3), face(-1, 0), grab(), wait(30)]);
/** Carries the named sticks into the hearth and sets each down there. */
const toTheHearth = (names: string[]) => each(names, (name) => [take(name), go(-3.6, -0.9), go(-4.2, -0.9), face(-1, 0), grab(), wait(40), go(-3.4, -0.9)]);

export const wrappingSolver = () =>
  script(
    ...unload(),
    go(-4.2, -2.4),
    take("match"),
    ...toTheHearth(["stick 1", "stick 2", "stick 3"]),
    until((w) => w.room.sliders[0]!.travel > 0.8, 5400),
    go(1.2, 1.0),
    go(1.2, 3.0),
    go(1.2, 5.0),
  );

describe("the Wrapping Room, played", () => {
  it.each([1, 2, 3, 4, 5, 6])("is cleared by a scripted elf, by the fire, before the clock runs out (seed %i)", async (seed) => {
    const r = await play(seed, "wrapping", wrappingSolver(), 7200);
    expect(r.events.slice(0, 2)).toEqual(["lit:wrapping", "cleared:wrapping"]);
  });

  it("can't be cleared in time without the fire, presents unloaded or not", async () => {
    const r = await play(1, "wrapping", script(...unload(), until(() => false, 7200)), 7200);
    expect(r.events).toEqual(["wrapped:wrapping"]);
  });

  it("won't light with two sticks in the hearth, nor with three and no match", async () => {
    const two = await play(1, "wrapping", script(go(-4.2, -2.4), take("match"), ...toTheHearth(["stick 2", "stick 1"]), go(-3.6, -0.9), wait(120)), 2400);
    expect(two.events).not.toContain("lit:wrapping");
    const noMatch = await play(1, "wrapping", script(...toTheHearth(["stick 1", "stick 2", "stick 3"]), go(-3.6, -0.9), wait(120)), 3000);
    expect(noMatch.events).not.toContain("lit:wrapping");
  });
});
