import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { HAND, LEAVING_CHAPTER, PICKUP, STRAY } from "../src/sim/oranMama";
import { befriender, walker } from "../src/sim/director";
import type { Player } from "../src/sim/director";
import { play } from "./play";
import { hintText } from "../src/view/hud";

/** Befriends the troop, but goes back for the plush whenever he's walked on without it. */
const caring = (): Player => {
  const befriend = befriender();
  const back = walker();
  return (t, w) => {
    if (w.phase === "won") return { ...IDLE, jump: w.canRelease && t % 2 === 0 }; // the lantern
    return w.anchor.waiting ? (back(w, { ...w.anchor.at, y: w.anchor.at.y - 0.085 }, 0.3) ?? IDLE) : befriend(t, w);
  };
};

describe("Oran-Mama, the plush", () => {
  it("is held at his side, close while grooming, and in front of him in his lap", () => {
    expect(HAND.hand.x).toBeGreaterThan(0.1);
    expect(HAND.lap.z).toBeGreaterThan(HAND.hand.z);
    expect(STRAY).toBeGreaterThan(PICKUP * 2);
    expect(LEAVING_CHAPTER).toBe(3); // IV, Growing Up
  });

  it("from Chapter IV is set down to groom, now and then left behind, and always picked up again", async () => {
    let left = 0;
    for (const seed of [1, 2, 3, 4]) {
      const events: string[] = [];
      let waited = 0;
      let back = 0;
      let wasWaiting = false;
      const player = caring();
      const run = await play(
        seed,
        (t, w) => {
          if (wasWaiting && w.anchor.held) back++;
          wasWaiting = w.anchor.waiting;
          if (w.anchor.waiting && w.grooming === undefined) {
            waited++;
            expect(hintText(w)).toMatch(/Oran-Mama/); // in free play, the hint says where she is
          }
          return player(t, w);
        },
        { until: (w) => w.phase === "released", ticks: 12_000 },
      );
      events.push(...run.events);
      expect(run.phase).toBe("released");
      expect(run.unheld).toBe(0); // in his hand before Chapter IV, and at dusk
      expect(run.setDown).toBeGreaterThan(0); // he set it down to groom
      if (waited > 0) {
        left++;
        expect(back).toBeGreaterThan(0); // and went back for it
      }
    }
    expect(left).toBeGreaterThan(0); // on some seeds he walks on without it
  });
});

describe("Oran-Mama in his model's hand", () => {
  it("follows the hand the view reports while she dangles, and goes back to HAND when it stops reporting", async () => {
    const { createHeadlessScene } = await import("@g/testing");
    const { createWorld } = await import("../src/sim/world");
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    let t = 0;
    const run = (n: number) => {
      for (const end = t + n; t < end; t++) world.step(t, IDLE);
    };
    run(30);
    const p = world.punch.mesh.position;
    const side = { x: world.anchor.at.x - p.x, z: world.anchor.at.z - p.z };
    const k = 0.4 / Math.hypot(side.x, side.z);
    const grip = { x: -side.x * k, y: -0.05, z: -side.z * k }; // his other side, as a clip might put it
    const fromGrip = () => Math.hypot(world.anchor.at.x - (p.x + grip.x), world.anchor.at.z - (p.z + grip.z));
    const before = fromGrip();
    world.grip(grip);
    run(90);
    expect(fromGrip()).toBeLessThan(0.2); // hanging from the hand the view reported
    expect(before).toBeGreaterThan(0.5);
    world.grip(undefined);
    run(90);
    expect(fromGrip()).toBeGreaterThan(0.5); // back at HAND
    dispose();
  });
});
