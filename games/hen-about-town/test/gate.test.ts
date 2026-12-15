import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createGate } from "../src/sim/gate";
import { createHen } from "../src/sim/hen";
import { BOXES, inYard } from "../src/sim/layout";

/** The ground and the yard's fence, as the world makes them. */
function yardOn(scene: Scene) {
  const solid = (name: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    mesh.position.set(x, y, z);
    new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: 0.8 }, scene).shape.filterMembershipMask = COLLISION_GROUPS.terrain;
  };
  solid("ground", 200, 1, 200, 0, -0.5, 0);
  for (const b of BOXES.filter((b) => b.name.startsWith("yard fence")))
    solid(b.name, b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
}

/** Walks her at (vx, vz) for `ticks`. */
function walk(physics: { step(): void }, hen: ReturnType<typeof createHen>, vx: number, vz: number, ticks: number) {
  for (let t = 0; t < ticks; t++) {
    hen.walk(vx, vz);
    physics.step();
    hen.observe();
  }
}

describe("her yard's gate", () => {
  it("stays shut on its own", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    yardOn(scene);
    const gate = createGate(scene);
    for (let t = 0; t < 120; t++) physics.step();
    expect(Math.abs(gate.angle)).toBeLessThan(0.02);
    gate.dispose();
    dispose();
  });

  it("swings inward as she pushes through from outside, and stays open after", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    yardOn(scene);
    const gate = createGate(scene);
    const hen = createHen(scene, { x: -10.1, y: 0, z: -16.5 });
    walk(physics, hen, 0, -3, 150);
    expect(inYard(hen.feet())).toBe(true);
    expect(hen.feet().z).toBeLessThan(-20.5);
    const open = gate.angle;
    expect(open).toBeGreaterThan(Math.PI / 4);
    walk(physics, hen, 0, 0, 120);
    expect(gate.angle).toBeGreaterThan(open - 0.1); // its hinge holds it
    hen.dispose();
    gate.dispose();
    dispose();
  });

  it("only shuts when she pushes it from inside: she can't walk out", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    yardOn(scene);
    const gate = createGate(scene);
    const hen = createHen(scene, { x: -10.1, y: 0, z: -21 });
    walk(physics, hen, 0, 3, 150);
    expect(inYard(hen.feet())).toBe(true);
    expect(Math.abs(gate.angle)).toBeLessThan(0.05);
    hen.dispose();
    gate.dispose();
    dispose();
  });
});
