import { MeshBuilder, NullEngine, PhysicsAggregate, PhysicsMotionType, PhysicsShapeType, Quaternion, Scene, Vector3 } from "@babylonjs/core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { COLLISION_GROUPS, type PartSpec, type Rapier, createRagdoll, enablePhysics, initPhysics, localPoint } from "../src";

let rapier: Rapier;
const engines: NullEngine[] = [];
beforeAll(async () => {
  rapier = await initPhysics();
});
afterEach(() => {
  for (const engine of engines.splice(0)) engine.dispose();
});

function headless(gravity = new Vector3(0, -9.81, 0)) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const physics = enablePhysics(scene, rapier, { stepMs: 1000 / 60, gravity });
  const ground = MeshBuilder.CreateBox("ground", { width: 40, height: 1, depth: 40 }, scene);
  ground.position.y = -0.5;
  new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene).shape.filterMembershipMask = COLLISION_GROUPS.terrain;
  return { scene, physics };
}

/** A little figure, standing with its feet at y = 0: a body, a head on it, an arm out to the side. */
const FIGURE: readonly PartSpec<"body" | "head" | "arm">[] = [
  { name: "body", shape: "sphere", radius: 0.2, mass: 1, at: [0, 0.4, 0] },
  { name: "head", from: "body", shape: "sphere", radius: 0.1, mass: 0.2, at: [0, 0.72, 0], joint: [0, 0.62, 0] },
  { name: "arm", from: "body", shape: "capsule", radius: 0.04, length: 0.3, mass: 0.1, at: [0.3, 0.4, 0], joint: [0.2, 0.5, 0] },
];

describe("createRagdoll", () => {
  it("stands its parts in the rest pose, turned and placed, jointed where the specs say", () => {
    const { scene, physics } = headless(Vector3.Zero());
    const turn = Quaternion.RotationAxis(Vector3.Up(), Math.PI / 2); // a quarter turn: +x goes to -z
    const doll = createRagdoll(scene, FIGURE, { prefix: "fig", origin: new Vector3(5, 1, 5), rest: [0, 0.4, 0], turn, visible: false });
    expect(doll.parts.body.position.asArray()).toEqual([5, 1, 5]);
    const arm = doll.parts.arm.position;
    expect([arm.x, arm.y, arm.z].map((n) => +n.toFixed(3))).toEqual([5, 1, 4.7]);
    expect(doll.parts.arm.name).toBe("fig-arm");
    expect(doll.parts.arm.isVisible).toBe(false);
    // Turned, the joints still agree with where the parts stand: with no gravity, nothing moves.
    const before = Object.values(doll.parts).map((m) => m.position.clone());
    for (let i = 0; i < 30; i++) physics.step();
    Object.values(doll.parts).forEach((m, i) => expect(Vector3.Distance(m.position, before[i]!)).toBeLessThan(1e-3));
    doll.dispose();
    expect(scene.getMeshByName("fig-arm")).toBeNull();
  });

  it("hangs parts from an anchor the game already has, which can be turned itself", () => {
    const { scene, physics } = headless(Vector3.Zero());
    const holder = MeshBuilder.CreateSphere("hand", { diameter: 0.05 }, scene);
    holder.position.set(0, 2, 0);
    holder.rotationQuaternion = Quaternion.RotationAxis(Vector3.Forward(), 1); // the anchor is turned; the ragdoll isn't
    const hand = new PhysicsAggregate(holder, PhysicsShapeType.SPHERE, { mass: 0 }, scene).body;
    hand.setMotionType(PhysicsMotionType.ANIMATED);
    const specs: PartSpec<"bob">[] = [{ name: "bob", from: "hand", shape: "sphere", radius: 0.05, mass: 0.1, at: [0, -0.3, 0], joint: [0, 0, 0] }];
    const doll = createRagdoll(scene, specs, { prefix: "p", origin: new Vector3(0, 2, 0), anchors: { hand: { body: hand, at: [0, 0, 0] } } });
    expect(localPoint(hand, new Vector3(0, 2, 0)).length()).toBeCloseTo(0);
    for (let i = 0; i < 30; i++) physics.step();
    expect(doll.parts.bob.position.y).toBeCloseTo(1.7, 2);
    expect(() => createRagdoll(scene, [{ ...specs[0]!, name: "lost", from: "nobody" }], { prefix: "q", origin: Vector3.Zero() })).toThrow(/nobody/);
  });

  it("flops onto the terrain, passing through movers without pushing them", () => {
    const { scene, physics } = headless();
    const box = MeshBuilder.CreateBox("mover", { size: 1 }, scene);
    box.position.set(0, 0.5, 0);
    const mover = new PhysicsAggregate(box, PhysicsShapeType.BOX, { mass: 50 }, scene);
    mover.shape.filterMembershipMask = COLLISION_GROUPS.mover;
    mover.shape.filterCollideMask = COLLISION_GROUPS.terrain | COLLISION_GROUPS.mover;
    const doll = createRagdoll(scene, FIGURE, { prefix: "f", origin: new Vector3(0, 1.5, 0), rest: [0, 0, 0], velocity: new Vector3(0, -1, 0) });
    for (let i = 0; i < 180; i++) physics.step();
    expect(box.position.x).toBeCloseTo(0, 3); // never shoved
    expect(box.position.z).toBeCloseTo(0, 3);
    expect(doll.parts.body.position.y).toBeLessThan(0.3); // fell through the box onto the ground
    expect(doll.parts.body.position.y).toBeGreaterThan(0.1);
  });

  it("takes its own friction, damping and groups, and sizes a capsule with no length by its radius", () => {
    const { scene } = headless();
    const specs: PartSpec<"nub">[] = [{ name: "nub", shape: "capsule", radius: 0.1, mass: 0.1, at: [0, 0, 0] }];
    const doll = createRagdoll(scene, specs, { prefix: "n", origin: Vector3.Zero(), friction: 0.2, linearDamping: 0.1, angularDamping: 0.2, membership: 0x8, collides: 0x9 });
    const box = doll.parts.nub.getBoundingInfo().boundingBox.extendSize;
    expect(box.y * 2).toBeCloseTo(0.2, 2);
    expect(doll.bodies.nub.getLinearDamping()).toBeCloseTo(0.1);
    expect(doll.bodies.nub.shape!.filterMembershipMask).toBe(0x8);
    expect(doll.bodies.nub.shape!.filterCollideMask).toBe(0x9);
    doll.dispose();
  });
});
