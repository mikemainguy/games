import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, VertexData } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { HEN_RADIUS, type Movement, createHen } from "../src/sim/hen";
import { BOUNDS } from "../src/sim/layout";
import { underfoot } from "../src/sim/puck";
import { HOP_ACROSS, HOP_UP, hopOff, nearEdge, sortContacts } from "../src/sim/ride";
import { ACCEL, LANES, type Vehicle, xOf } from "../src/sim/traffic";
import { type VehicleShape, createVehicleBodies, velocityOf, yawFor } from "../src/sim/vehicleBodies";

const DT = 1 / 60;
const car = (o: Partial<Vehicle> = {}): Vehicle => ({ id: 0, lane: 0, kind: "car", t: -20, v: 0, attentive: true, honked: false, paint: 0, ...o });

/** A closed box 1.2 m tall standing on y = 0, as triangles: like a vehicle file's collision shell. */
function boxShell(): VertexData & VehicleShape {
  const data = VertexData.CreateBox({ width: 1.9, height: 1.2, depth: 4.6 });
  const positions = Array.from(data.positions!);
  for (let i = 1; i < positions.length; i += 3) positions[i]! += 0.6;
  return Object.assign(data, { positions, indices: Array.from(data.indices!) });
}

/**
 * Mabel dropped onto a vehicle, then driven along with it, as the world does each tick:
 * traffic moves, the bodies follow it through the physics step, and what's under her carries her.
 */
async function ride(shape: VehicleShape | undefined, speed: number, movement: Movement = "scripted", ticks = 300) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const ground = MeshBuilder.CreateBox("ground", { width: 400, height: 1, depth: 400 }, scene);
  ground.position.y = -0.5;
  new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene);
  const v = car();
  const bodies = createVehicleBodies(scene, () => shape);
  const hen = createHen(scene, { x: xOf(v) + 0.5, y: 2.2, z: LANES[0]!.z }, movement);
  let [hits, on, spin] = [0, 0, 0];
  for (let i = 0; i < ticks; i++) {
    v.v = i > 60 ? Math.min(speed, v.v + ACCEL * DT) : 0; // she lands on it standing still, then it pulls away as traffic does
    v.t += v.v * DT;
    bodies.sync([v]);
    hen.walk(0, 0); // standing still on it: in physics, that's her feet pushing to keep up with it
    physics.step();
    spin = Math.max(spin, hen.mesh.physicsBody!.getAngularVelocity().length());
    const { under, hit } = sortContacts(hen.contacts, bodies.vehicleOf, hen.mesh.position.y, HEN_RADIUS);
    hen.observe(() => 0, under && velocityOf(under));
    if (hit) hits++;
    if (under && hen.grounded) on++;
  }
  const result = { hits, on, spin, offset: hen.feet().x - xOf(v), feet: hen.feet().y, grounded: hen.grounded, count: bodies.count };
  bodies.sync([]);
  const after = bodies.count;
  hen.dispose();
  bodies.dispose();
  dispose();
  return { ...result, after };
}

describe("riding: what's under her feet, and getting off", () => {
  it("counts a contact low on her as underfoot, and one at her side as a hit", () => {
    expect(underfoot(0.1, 0.25, 0.25)).toBe(true);
    expect(underfoot(0.25, 0.25, 0.25)).toBe(false);
    const a = { name: "a" };
    const b = { name: "b" };
    const of = (body: string) => (body === "a" ? a : body === "b" ? b : undefined);
    const low = { x: 0, y: 0, z: 0 };
    const side = { x: 0.25, y: 0.25, z: 0 };
    expect(sortContacts([{ body: "a", point: low }, { body: "b", point: side }, { body: "ground", point: low }], of, 0.25, 0.25)).toEqual({ under: a, hit: b });
    expect(sortContacts([{ body: "a", point: side }], of, 0.25, 0.25, a)).toEqual({ under: undefined, hit: undefined }); // the one that carried her
    expect(sortContacts([{ body: "a", point: low }, { body: "a", point: side }], of, 0.25, 0.25)).toEqual({ under: a, hit: undefined }); // the one she's on
  });

  it("hops her off before the edge of town, towards a spot and no further than a hop reaches", () => {
    expect(nearEdge(BOUNDS.x1 - 1, 1)).toBe(true);
    expect(nearEdge(BOUNDS.x1 - 1, -1)).toBe(false);
    expect(nearEdge(BOUNDS.x0 + 1, -1)).toBe(true);
    expect(nearEdge(0, 1)).toBe(false);
    const level = hopOff({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 2 });
    expect(level.y).toBe(HOP_UP);
    expect(level.z * ((2 * HOP_UP) / 9.81)).toBeCloseTo(2); // lands on the spot
    const down = hopOff({ x: 0, y: 1.3, z: 0 }, { x: 0, y: 0, z: 2 });
    const flight = (HOP_UP + Math.sqrt(HOP_UP ** 2 + 2 * 9.81 * 1.3)) / 9.81;
    expect(down.z * flight).toBeCloseTo(2); // from a roof, she falls further: a slower hop lands on it
    const far = hopOff({ x: 0, y: 1, z: 0 }, { x: 30, y: 0, z: 0 });
    expect(far.x).toBeCloseTo(HOP_ACROSS);
    expect(hopOff({ x: 1, y: 0, z: 1 }, { x: 1, y: 0, z: 1 })).toEqual({ x: 0, y: HOP_UP, z: 0 });
  });

  it("faces each vehicle along its lane, and moves it at its speed", () => {
    expect(yawFor(LANES[0]!)).toBeCloseTo(Math.PI / 2);
    expect(yawFor(LANES[1]!)).toBeCloseTo(-Math.PI / 2);
    expect(velocityOf(car({ lane: 1, v: 5 }))).toEqual({ x: -5, y: 0, z: 0 });
  });

  it.each([
    { as: "its box", shape: undefined, top: 1.5, movement: "scripted" },
    { as: "its collision shell", shape: boxShell(), top: 1.2, movement: "scripted" },
    { as: "its box", shape: undefined, top: 1.5, movement: "physics" },
    { as: "its collision shell", shape: boxShell(), top: 1.2, movement: "physics" },
  ] as const)("lands her on a vehicle ($as) without a bump, and carries her when it drives off ($movement movement)", async ({ shape, top, movement }) => {
    const run = await ride(shape, 8, movement);
    if (movement === "physics") expect(run.spin).toBeLessThan(1e-6); // a puck: it slides, never rolls
    expect(run.hits).toBe(0);
    expect(run.grounded).toBe(true);
    expect(run.feet).toBeCloseTo(top, 1);
    expect(run.on).toBeGreaterThan(200);
    expect(Math.abs(run.offset - 0.5)).toBeLessThan(0.3); // still where she landed on it, 25 m on
    expect(run.count).toBe(1);
    expect(run.after).toBe(0); // gone with its vehicle
  });
});
