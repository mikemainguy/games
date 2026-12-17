import { describe, expect, it } from "vitest";
import { each, fetch, go, script, toss, wait } from "./bot";
import { play } from "./play";

/** Carries three sacks up the mail shelf and tosses them into the pan, then walks out under the door. */
export const mailSolver = () =>
  script(
    ...each(["sack 1", "sack 2", "sack 3"], (name) => [
      ...fetch(name),
      go(-2.6, -0.4),
      go(-2.6, 0.5, { jump: true }),
      go(-2.6, 1.4, { jump: true }),
      go(-1.8, 2.6),
      toss(1, 0),
      wait(40),
      go(-2.6, 1.2),
      go(-2.6, -0.6),
    ]),
    go(3.6, 2.6),
    go(3.6, 5.0),
  );

describe("the Mail Room, played", () => {
  it("is cleared by a scripted elf", async () => {
    const r = await play(1, "mail", mailSolver(), 7200);
    expect(r.events).toContain("cleared:mail");
  });
});
