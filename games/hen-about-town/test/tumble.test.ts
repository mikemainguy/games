import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, Quaternion } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { WALK_SPEED, createHen } from "../src/sim/hen";
import { LIMBS, MAX_TICKS, MIN_TICKS, SETTLE_TICKS, isStill, settleStep } from "../src/sim/tumble";

describe("a bump's tumble (physics movement)", () => {
  it("gets her up once she's lain still a while, never too soon, and always in the end", () => {
    expect(isStill(0.1, 0.1)).toBe(true);
    expect(isStill(1, 0.1)).toBe(false);
    expect(isStill(0.1, 3)).toBe(false);
    expect(settleStep(SETTLE_TICKS - 1, MIN_TICKS, 0, 0)).toEqual({ still: SETTLE_TICKS, done: true });
    expect(settleStep(SETTLE_TICKS - 1, MIN_TICKS - 1, 0, 0).done).toBe(false); // too soon
    expect(settleStep(5, 50, 2, 0)).toEqual({ still: 0, done: false }); // moving again: the count starts over
    expect(settleStep(0, MAX_TICKS, 2, 5).done).toBe(true);
  });

  it("rolls her as a ball with her parts flopping on, then stands her up a puck again", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const ground = MeshBuilder.CreateBox("ground", { width: 100, height: 1, depth: 100 }, scene);
    ground.position.y = -0.5;
    const terrain = new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene);
    terrain.shape.filterMembershipMask = COLLISION_GROUPS.terrain;
    const hen = createHen(scene, { x: 0, y: 0, z: 0 }, "physics");
    const step = () => {
      physics.step();
      hen.observe(() => 0);
    };
    for (let i = 0; i < 10; i++) step();
    expect(hen.startTumble(Math.PI / 2)).toBe(true);
    hen.knock({ x: 5, y: 4, z: 0 });
    expect(Object.keys(hen.tumble!.limbs).sort()).toEqual(LIMBS.map((l) => l.name).sort());
    let [spun, apart, ticks] = [0, 0, 0];
    while (hen.tumble && ticks < 1000) {
      step();
      ticks++;
      spun = Math.max(spun, hen.mesh.physicsBody!.getAngularVelocity().length());
      if (hen.tumble) for (const m of Object.values(hen.tumble.limbs)) apart = Math.max(apart, m.position.subtract(hen.mesh.position).length());
    }
    expect(spun).toBeGreaterThan(5); // a ball now: it rolled
    expect(apart).toBeLessThan(0.5); // her parts stayed on
    expect(ticks).toBeGreaterThanOrEqual(MIN_TICKS);
    expect(ticks).toBeLessThanOrEqual(MAX_TICKS);
    expect(hen.feet().x).toBeGreaterThan(1); // it carried her off
    // A puck again: upright, and walking doesn't roll her.
    step();
    for (let i = 0; i < 30; i++) {
      hen.walk(WALK_SPEED, 0);
      step();
    }
    const turn = hen.mesh.rotationQuaternion ?? Quaternion.Identity();
    expect(Math.abs(turn.w)).toBeCloseTo(1, 3);
    expect(hen.mesh.physicsBody!.getAngularVelocity().length()).toBeLessThan(1e-6);
    expect(hen.velocity.x).toBeCloseTo(WALK_SPEED, 0);
    expect(hen.startTumble(0)).toBe(true); // and a second bump tumbles her again; disposing ends it
    hen.dispose();
    dispose();
  });

  it("only dazes her with scripted movement", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const hen = createHen(scene, { x: 0, y: 0, z: 0 });
    expect(hen.startTumble(0)).toBe(false);
    expect(hen.tumble).toBeUndefined();
    hen.endTumble();
    hen.dispose();
    dispose();
  });
});
