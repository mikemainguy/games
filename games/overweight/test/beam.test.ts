import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { type BeamSpec, createBeam } from "../src/sim/beam";
import { inGroup } from "../src/sim/groups";

const pan = (name: string) => ({ name, width: 1.2, depth: 1.2, mass: 4, drop: 1.5, sides: { north: 0.15, south: 0.15, east: 0.15, west: 0.15 } });
const SPEC: BeamSpec = { name: "beam", pivot: { x: 0, y: 3, z: 0 }, arms: [2, 2], mass: 20, limit: 0.4, hang: [pan("left"), pan("right")] };

/** A load dropped into a tray from just above it. */
function load(scene: Scene, x: number, y: number, mass: number) {
  const mesh = MeshBuilder.CreateBox("load", { size: 0.4 }, scene);
  mesh.position.set(x, y, 0);
  const a = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass, friction: 0.9 }, scene);
  inGroup(a.shape, "load");
  return mesh;
}

async function settle(loads: [number, number]) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const beam = createBeam(scene, SPEC);
  const [l, r] = [beam.trays[0]!.mesh.position, beam.trays[1]!.mesh.position];
  if (loads[0]) load(scene, l.x, l.y + 0.4, loads[0]);
  if (loads[1]) load(scene, r.x, r.y + 0.4, loads[1]);
  runTicks(240, () => physics.step());
  const result = { angle: beam.angle, left: beam.end(0), right: beam.end(1) };
  dispose();
  return result;
}

describe("balance beam", () => {
  it("stays level with nothing or the same on both sides", async () => {
    expect(Math.abs((await settle([0, 0])).angle)).toBeLessThan(0.02);
    expect(Math.abs((await settle([10, 10])).angle)).toBeLessThan(0.02);
  });

  it("tips towards the heavier side, as far as its limit", async () => {
    const right = await settle([0, 10]);
    expect(right.angle).toBeLessThan(-0.35); // +x end down
    expect(right.right.y).toBeLessThan(right.left.y);
    const left = await settle([12, 2]);
    expect(left.angle).toBeGreaterThan(0.35);
  });
});

describe("a beam turned to run along a side wall", () => {
  it("lies front to back, starts at its angle, and still tips toward the heavier end", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const beam = createBeam(scene, {
      name: "turned",
      pivot: { x: -4, y: 2, z: 0 },
      arms: [2, 1],
      mass: 5,
      limit: 0.5,
      yaw: -Math.PI / 2,
      startAngle: -0.5,
      hang: [{ name: "front pan", width: 0.5, depth: 0.5, mass: 1, drop: 0.5, sides: { north: 0, south: 0, east: 0, west: 0 } }, { name: "back weight", width: 0.5, depth: 0.5, mass: 10, drop: 0.5, sides: { north: 0, south: 0, east: 0, west: 0 } }],
    });
    expect(beam.angle).toBeCloseTo(-0.5, 3);
    const [front, back] = [beam.end(0), beam.end(1)];
    expect(front.x).toBeCloseTo(-4, 3);
    expect(front.z).toBeLessThan(-1.5); // the long arm reaches to the front
    expect(back.z).toBeGreaterThan(0.5);
    runTicks(240, () => physics.step());
    expect(beam.angle).toBeLessThan(-0.45); // the heavy back end stays down
    beam.dispose();
    dispose();
  });
});
