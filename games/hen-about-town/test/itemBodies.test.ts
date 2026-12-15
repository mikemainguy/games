import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, Quaternion, StandardMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { createRng } from "@g/core";
import { COLLISION_GROUPS } from "@g/physics";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import type { ItemSpec } from "../src/levels";
import { ITEM_SHAPES, centrePoint, grabPoint } from "../src/levels/itemShapes";
import { startErrands } from "../src/sim/errands";
import { beakAt, createItemBodies, dangle, turnToward } from "../src/sim/itemBodies";
import { createItems } from "../src/view/items";
import type { Looks } from "../src/view/looks";

const megaphone: ItemSpec = { id: "m", kind: "megaphone", name: "the megaphone", from: { x: 0, z: 0 }, to: "coop", deliver: "Take it.", deliveryLine: "Ta." };
const letter: ItemSpec = { id: "l", kind: "letter", name: "the letter", from: { x: 3, z: 0 }, to: "coop", deliver: "Take it.", deliveryLine: "Ta." };

async function setup() {
  const { scene, physics, dispose } = await createHeadlessScene();
  const ground = MeshBuilder.CreateBox("ground", { width: 40, height: 1, depth: 40 }, scene);
  ground.position.y = -0.5;
  const floor = new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0, friction: 0.8 }, scene);
  floor.shape.filterMembershipMask = COLLISION_GROUPS.terrain;
  const items = [megaphone, letter];
  const errands = startErrands(createRng(1), items);
  const bodies = createItemBodies(scene, items);
  const run = (ticks: number, feet = { x: 0, y: 0, z: 0 }, facing = 0) => {
    for (let t = 0; t < ticks; t++) {
      bodies.before(errands, feet, facing);
      physics.step();
      bodies.after(errands);
    }
  };
  return { scene, errands, bodies, run, dispose };
}

/** Where the megaphone's grab is in the world, from its body. */
const grabOf = (at: { x: number; y: number; z: number }, turn: readonly number[]) =>
  new Vector3(...grabPoint(ITEM_SHAPES.megaphone!)).applyRotationQuaternion(Quaternion.FromArray(turn)).addInPlace(new Vector3(at.x, at.y, at.z));

describe("the megaphone's body", () => {
  it("has a shape: a hull and a grab within it", () => {
    const { hull, grab } = ITEM_SHAPES.megaphone!;
    expect(hull.length).toBeGreaterThan(8);
    for (let a = 0; a < 3; a++) {
      expect(grab[a]!).toBeGreaterThanOrEqual(Math.min(...hull.map((p) => p[a]!)) - 1e-3);
      expect(grab[a]!).toBeLessThanOrEqual(Math.max(...hull.map((p) => p[a]!)) + 1e-3);
    }
  });

  it("lies on the ground where it waits, and only an item with a shape gets a body", async () => {
    const { errands, bodies, run, dispose } = await setup();
    run(90);
    expect(bodies.bodies[0]).toBeDefined();
    expect(bodies.bodies[1]).toBeUndefined();
    const at = errands.items[0]!.at!;
    expect(Math.hypot(at.x, at.z)).toBeLessThan(0.3);
    expect(at.y).toBeGreaterThan(-0.01);
    expect(at.y).toBeLessThan(0.1);
    expect(errands.items[0]!.turn).toHaveLength(4);
    expect(errands.items[1]!.turn).toBeUndefined();
    bodies.dispose();
    dispose();
  });

  it("carried, hangs from her beak by its grab, following her; dropped, falls where it is", async () => {
    const { errands, bodies, run, dispose } = await setup();
    run(5);
    errands.items[0] = { state: "carried" };
    let feet = { x: 0, y: 0, z: 0 };
    for (let t = 0; t < 120; t++) {
      feet = { x: t * 0.02, y: 0, z: 0 }; // walking east at 1.2 m/s
      run(1, feet, Math.PI / 2);
    }
    const s = errands.items[0]!;
    expect(s.state).toBe("carried");
    const body = bodies.bodies[0]!;
    const centre = body.transformNode.position;
    expect(Vector3.Distance(grabOf(centre, s.turn!), beakAt(feet, Math.PI / 2))).toBeLessThan(0.05);
    errands.items[0] = { state: "lying", at: { ...feet } };
    run(120, feet);
    const fell = errands.items[0]!.at!;
    expect(fell.y).toBeLessThan(0.15);
    expect(Math.abs(fell.x - feet.x)).toBeLessThan(1);
    bodies.dispose();
    dispose();
  });

  it("carried, her grip holds it dangling: it sways as she sets off, then settles back", async () => {
    const { scene, errands, bodies, run, dispose } = await setup();
    run(5);
    errands.items[0] = { state: "carried" };
    const beak = scene.getTransformNodeByName("beak anchor")!;
    const sway = () => {
      const rel = Quaternion.FromArray(errands.items[0]!.turn!).multiply(Quaternion.Inverse(beak.rotationQuaternion!));
      return 2 * Math.acos(Math.min(1, Math.abs(rel.w))); // from dangling
    };
    let [feet, v, most] = [{ x: 0, y: 0, z: 0 }, 0, 0];
    run(30, feet);
    for (let t = 0; t < 60; t++) {
      v = Math.min(3, v + 0.3); // setting off hard, at about 18 m/s² (as she does), to 3 m/s
      feet = { x: 0, y: 0, z: feet.z + v / 60 };
      run(1, feet);
      most = Math.max(most, sway());
    }
    expect(most).toBeGreaterThan(0.05); // it does swing
    expect(most).toBeLessThan(Math.PI / 3); // but not round her beak
    run(60, feet);
    expect(sway()).toBeLessThan(0.5);
    bodies.dispose();
    dispose();
  });

  it("turning about as she sets off, her beak swings round and the megaphone stays in her grip", async () => {
    const { scene, errands, bodies, run, dispose } = await setup();
    run(5);
    errands.items[0] = { state: "carried" };
    run(60, { x: 0, y: 0, z: 0 }, 0);
    const beak = scene.getTransformNodeByName("beak anchor")!;
    const sway = () => {
      const rel = Quaternion.FromArray(errands.items[0]!.turn!).multiply(Quaternion.Inverse(beak.rotationQuaternion!));
      return 2 * Math.acos(Math.min(1, Math.abs(rel.w))); // how far it's turned from how her beak holds it
    };
    const before = sway();
    let [feet, most] = [{ x: 0, y: 0, z: 0 }, 0];
    for (let t = 0; t < 60; t++) {
      feet = { x: 0, y: 0, z: feet.z - Math.min(3, 0.3 * (t + 1)) / 60 }; // off the other way at once (facing jumps)
      run(1, feet, Math.PI);
      most = Math.max(most, sway());
    }
    const fwd = new Vector3(0, 0, 1).applyRotationQuaternion(Quaternion.FromArray(errands.items[0]!.turn!));
    expect(fwd.z).toBeLessThan(-0.7); // turned round with her
    expect(most - before).toBeLessThan(Math.PI / 2); // it trails as she turns, but isn't flung round her beak (~150°)
    bodies.dispose();
    dispose();
  });

  it("turnToward goes the short way, by at most a step", () => {
    expect(turnToward(0, 1, 0.1)).toBeCloseTo(0.1);
    expect(turnToward(0, 0.05, 0.1)).toBeCloseTo(0.05);
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1); // across ±π
  });

  it("dangles: carried and still, its weight hangs straight under her beak, its front her way", async () => {
    const shape = ITEM_SHAPES.megaphone!;
    const turn = (q: Quaternion, p: readonly number[]) => new Vector3(...p).applyRotationQuaternion(q);
    const hang = dangle(shape);
    const under = turn(hang, centrePoint(shape)).subtract(turn(hang, grabPoint(shape)));
    expect(Math.hypot(under.x, under.z)).toBeLessThan(1e-6);
    expect(under.y).toBeLessThan(0);
    expect(turn(hang, [0, 0, 1]).z).toBeGreaterThan(0.5); // its front still ahead
    const { errands, bodies, run, dispose } = await setup();
    run(5);
    errands.items[0] = { state: "carried" };
    const feet = { x: 0, y: 0, z: 0 };
    run(120, feet, Math.PI / 2);
    const q = Quaternion.FromArray(errands.items[0]!.turn!);
    const at = bodies.bodies[0]!.transformNode.position;
    const weight = turn(q, centrePoint(shape)).addInPlace(at);
    const beak = beakAt(feet, Math.PI / 2);
    expect(Math.hypot(weight.x - beak.x, weight.z - beak.z)).toBeLessThan(0.02);
    expect(weight.y).toBeLessThan(beak.y - 0.08);
    bodies.dispose();
    dispose();
  });

  it("has no body while someone has it", async () => {
    const { errands, bodies, run, scene, dispose } = await setup();
    run(2);
    errands.items[0] = { state: "done" };
    run(1);
    expect(bodies.bodies[0]).toBeUndefined();
    expect(scene.getMeshByName("item 0 body")).toBeNull();
    bodies.dispose();
    dispose();
  });

  it("is drawn as its body is: carried, its grab at her beak as drawn", async () => {
    const { scene, errands, run, dispose } = await setup();
    const looks = { paint: (name: string) => new StandardMaterial(name, scene) } as unknown as Looks;
    const view = createItems(scene, looks, ["megaphone", "letter"]);
    const beak = new TransformNode("beak", scene);
    beak.position.set(1, 0.5, 2);
    beak.computeWorldMatrix(true);
    run(30);
    view.update(errands, beak, 16);
    const node = scene.getTransformNodeByName("item 0 megaphone")!;
    expect(node.position.x).toBeCloseTo(errands.items[0]!.at!.x);
    expect(node.rotationQuaternion).not.toBeNull();
    errands.items[0] = { state: "carried", turn: [0, 0, 0, 1] };
    view.update(errands, beak, 16);
    expect(grabOf(node.position, [0, 0, 0, 1]).subtract(new Vector3(1, 0.5, 2)).length()).toBeLessThan(1e-6);
    errands.items[0] = { state: "carried" }; // no body yet (from the start, in her beak): hangs by its grip
    view.update(errands, beak, 16);
    expect(node.parent).toBe(beak);
    expect(node.rotationQuaternion).toBeNull();
    view.dispose();
    dispose();
  });
});
