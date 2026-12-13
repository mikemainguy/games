import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { groundAt } from "../src/sim/layout";
import { PARTS, createRagdoll } from "../src/sim/ragdoll";
import { createWorld } from "../src/sim/world";

describe("the plush's ragdoll", () => {
  it("dangles from a moving hand without coming apart, falls when let go, and comes back to the hand", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const start = world.layout.start;
    const handAt = (t: number) => {
      const x = start.x + Math.cos(t / 60) * 1.5;
      const z = start.z + Math.sin(t / 60) * 1.5; // about 1.5 m/s round a circle
      return { x, y: groundAt(world.layout, x, z) + 0.22, z };
    };
    const doll = createRagdoll(scene, handAt(0));
    let worst = 0;
    for (let t = 0; t < 600; t++) {
      doll.hold(handAt(t));
      world.step(t, IDLE);
      const h = handAt(t);
      worst = Math.max(worst, Math.hypot(doll.at.x - h.x, doll.at.y - h.y, doll.at.z - h.z));
    }
    console.log("worst distance from hand while carried", worst.toFixed(3));
    expect(worst).toBeLessThan(0.45); // it hangs by its arm, never flies off
    for (const part of PARTS) expect(Number.isFinite(doll.parts[part.name].position.y)).toBe(true);

    doll.drop();
    expect(doll.held).toBe(false);
    for (let t = 600; t < 840; t++) world.step(t, IDLE);
    const down = { ...doll.at };
    const floor = groundAt(world.layout, down.x, down.z);
    console.log("lying at", (down.y - floor).toFixed(3), "above the ground");
    expect(down.y - floor).toBeLessThan(0.15);
    expect(down.y - floor).toBeGreaterThan(-0.05);

    const near = { x: down.x + 0.3, y: floor + 0.25, z: down.z };
    doll.grab(near);
    for (let t = 840; t < 960; t++) {
      doll.hold(near);
      world.step(t, IDLE);
    }
    expect(Math.hypot(doll.at.x - near.x, doll.at.z - near.z)).toBeLessThan(0.3);

    const far = handAt(0);
    doll.fetch(far);
    for (let t = 960; t < 1000; t++) {
      doll.hold(far);
      world.step(t, IDLE);
    }
    expect(Math.hypot(doll.at.x - far.x, doll.at.z - far.z)).toBeLessThan(0.3);
    doll.dispose();
    world.dispose();
    dispose();
  });
});
