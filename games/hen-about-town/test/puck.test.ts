import { MeshBuilder, PhysicsAggregate, PhysicsShapeType } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { GROUND_ACCEL, HEN_RADIUS, WALK_SPEED, createHen } from "../src/sim/hen";
import { footingOf, pushFor } from "../src/sim/puck";

describe("the puck: physics movement", () => {
  it("pushes towards walking speed over what's underfoot, by no more than its grip", () => {
    const still = { x: 0, y: 0, z: 0 };
    expect(pushFor(still, still, { x: 3, z: 0 }, 0.4)).toEqual({ x: 0.4, z: 0 });
    expect(pushFor({ x: 8, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, { x: 0, z: 0 }, 0.4)).toEqual({ x: 0, z: 0 }); // keeping up with a car
    expect(pushFor(still, { x: 8, y: 0, z: 0 }, { x: 0, z: 0 }, 0.4).x).toBeCloseTo(0.4); // landed on one: it skids to catch up
    const low = { x: 0, y: 0, z: 0 };
    expect(footingOf([{ body: "wall", point: { x: 0.25, y: 0.25, z: 0 } }, { body: "car", point: low }], 0.25, 0.25)).toBe("car");
    expect(footingOf([{ body: "wall", point: { x: 0.25, y: 0.25, z: 0 } }], 0.25, 0.25)).toBeUndefined();
  });

  it("walks her by impulses to walking speed, stands her on the ground by her contacts, jumps and knocks her", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const ground = MeshBuilder.CreateBox("ground", { width: 100, height: 1, depth: 100 }, scene);
    ground.position.y = -0.5;
    new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene);
    const hen = createHen(scene, { x: 0, y: 0, z: 0 }, "physics");
    const tick = (n: number, walk = true) => {
      for (let i = 0; i < n; i++) {
        if (walk) hen.walk(WALK_SPEED, 0);
        physics.step();
        hen.observe(() => 0);
      }
    };
    tick(10, false);
    expect(hen.grounded).toBe(true); // from what she touches, not the layout
    tick(Math.ceil(WALK_SPEED / GROUND_ACCEL) + 5);
    expect(hen.velocity.x).toBeCloseTo(WALK_SPEED, 1);
    expect(hen.feet().x).toBeGreaterThan(0.3);
    hen.rise(3.3);
    expect(hen.grounded).toBe(false);
    tick(5);
    expect(hen.feet().y).toBeGreaterThan(HEN_RADIUS / 2);
    hen.knock({ x: 0, y: 4, z: -3 });
    expect(hen.velocity).toEqual({ x: 0, y: 4, z: -3 });
    expect(hen.grounded).toBe(false);
    hen.dispose();
    dispose();
  });
});
