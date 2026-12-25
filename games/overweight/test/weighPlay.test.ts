import { describe, expect, it } from "vitest";
import { each, fetch, go, script, toss, wait } from "./bot";
import { play } from "./play";

/** Loads presents onto the pallet from the loading step, then rings the bell. */
export const weighSolver = (weights: number[], settle = 360) =>
  script(
    ...each(weights, (lbs) => [...fetch(`present ${lbs} lbs`, 1.3), go(-0.2, 1.8), go(0.75, 1.8, { jump: true }), wait(20), toss(1, 0), wait(30), go(-0.3, 1.8)]),
    wait(settle),
    go(3.0, -1.6),
    go(4.1, -1.6, { jump: true }),
    wait(30),
  );

describe("the Weigh Station, played", () => {
  it("is won by loading exactly the allowance and ringing the bell", async () => {
    const r = await play(1, "weigh", weighSolver([22, 18, 12]), 7200);
    expect(r.events).toContain("rang:right");
    expect(r.phase).toBe("won");
  });

  it("bonks when the needle's still swinging, by which way it's leaning", async () => {
    const heavy = await play(1, "weigh", weighSolver([22, 18, 16], 0), 4000);
    expect(heavy.events.filter((e) => e.startsWith("rang"))[0]).toBe("rang:heavy");
  });

  it("stays won: R does nothing once the sleigh's away", async () => {
    const r = await play(1, "weigh", weighSolver([22, 18, 12]), 3000, (w) => {
      if (w.phase === "won") w.restartRoom();
    });
    expect(r.phase).toBe("won");
  });

  it("bonks when the pallet's light", async () => {
    const r = await play(1, "weigh", weighSolver([22, 18]), 4000);
    expect(r.events).toContain("rang:light");
    expect(r.phase).toBe("playing");
  });
});
