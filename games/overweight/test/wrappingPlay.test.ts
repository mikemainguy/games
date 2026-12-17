import { describe, expect, it } from "vitest";
import { face, fetch, go, grab, script, until, wait } from "./bot";
import { play } from "./play";

/** Unloads the presents from the door's pan, tosses the cocoa pot in beside the ice, waits for the melt, walks out. */
const wrappingSolver = () =>
  script(
    ...fetch("present 2"),
    face(-1, 0),
    grab(),
    wait(30),
    ...fetch("present 1"),
    face(-1, 0),
    grab(),
    wait(30),
    ...fetch("cocoa pot"),
    go(1.4, 2.0),
    face(1, 0.4),
    grab(),
    until((w) => w.room.sliders[0]!.travel > 0.8, 5400),
    go(1.2, 1.0),
    go(1.2, 3.0),
    go(1.2, 5.0),
  );

describe("the Wrapping Room, played", () => {
  it("is cleared by a scripted elf", async () => {
    const r = await play(1, "wrapping", wrappingSolver(), 7200);
    expect(r.events).toContain("cleared:wrapping");
  });
});
