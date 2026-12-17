import { describe, expect, it } from "vitest";
import { face, fetch, go, grab, push, repeat, script, toss, until, wait } from "./bot";
import { play } from "./play";

const ball = (w: import("../src/sim/world").World) => w.room.loads.find((l) => l.kind === "snowball")!;

/** Rolls the snowball round the drift till it's heavy enough, carries it up the steps, sets it in the pan, crosses the deck. */
const cocoaSolver = () =>
  script(
    repeat(
      (w) => ball(w).mass >= 17.5,
      () => [...fetch("snowball"), go(-5.3, -1.2), face(1, 0), grab(), wait(40), go(-5.5, -1.2), push("snowball", -2.9, -1.2)],
    ),
    ...fetch("snowball"),
    go(-2.4, -2.7),
    go(-0.6, -2.7),
    go(-0.6, 1.0, { jump: true }),
    go(-1.2, 1.9),
    toss(-1, 0),
    until((w) => w.room.sliders[0]!.travel > 0.9, 600),
    wait(30),
    go(2.0, 1.9),
    go(5.2, 1.9),
  );

describe("the Cocoa Boiler, played", () => {
  it("is cleared by a scripted elf", async () => {
    const r = await play(1, "cocoa", cocoaSolver(), 7200, (w, t) => {
      if (t > 100 && t < 760 && t % 20 === 0) { const b = ball(w); console.log("B", t, b.node.position.y.toFixed(2), b.size.toFixed(2), b.mass.toFixed(1), w.elf.holding?.name, b.body.getLinearVelocity().length().toFixed(2)); }
      if (t % 120 === 0) console.log(t, w.phase, w.elf.mesh.position.asArray().map((v) => v.toFixed(2)).join(","), w.elf.holding?.name ?? "-", "deck", w.room.sliders[0]?.travel.toFixed(2), w.room.loads.map((l) => `${l.name} ${l.mass.toFixed(1)}kg ${l.size.toFixed(2)} @${l.node.position.asArray().map((v) => v.toFixed(1)).join(",")}`).join(" "));
    });
    console.log(r);
    expect(r.events).toContain("cleared:cocoa");
  });
});
