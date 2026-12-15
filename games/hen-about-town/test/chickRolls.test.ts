import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, StandardMaterial } from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { knockback } from "../src/sim/bump";
import { createChickRolls } from "../src/sim/chickRolls";
import { chickStep, createChicks, strand } from "../src/sim/chicks";
import { createHen } from "../src/sim/hen";
import { LANES, type Vehicle } from "../src/sim/traffic";
import { createChickModels } from "../src/view/chickModels";
import type { Looks } from "../src/view/looks";

const LANE = LANES[0]!;
/** A car driving east at 10 m/s, its front just past x = 0. */
const car = (): Vehicle => ({ id: 0, lane: 0, kind: "car", t: -2.2, v: 10, attentive: true, honked: false, paint: 0 });

describe("the chicks' line", () => {
  it("stops when she flaps: off the road they wait, on it they run for the sidewalk", () => {
    const chicks = createChicks([{ x: 0, y: 0, z: -10 }, { x: 0, y: 0, z: LANE.z }, { x: 5, y: 0, z: -10 }]);
    for (const c of chicks.slice(0, 2)) c.state = "following";
    strand(chicks);
    expect(chicks.map((c) => c.state)).toEqual(["lost", "scattered", "lost"]);
  });

  it("joins her only while she's on her feet", () => {
    const chicks = createChicks([{ x: 0, y: 0, z: 0 }]);
    expect(chickStep(chicks, { x: 0.5, y: 0.3, z: 0 }, [], 1 / 60, false)).toEqual([]);
    expect(chickStep(chicks, { x: 0.5, y: 0, z: 0 }, [], 1 / 60, true)).toEqual([{ type: "joined", chick: 0 }]);
  });
});

describe("a chick hit by a vehicle", () => {
  it("rolls as a ball, much further than she does, then runs for the sidewalk", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const ground = MeshBuilder.CreateBox("ground", { width: 200, height: 1, depth: 200 }, scene);
    ground.position.y = -0.5;
    new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene).shape.filterMembershipMask = COLLISION_GROUPS.terrain;
    const at = { x: 0, y: 0, z: LANE.z };

    const hen = createHen(scene, at, "physics");
    hen.startTumble(0);
    hen.knock(knockback(car(), at));
    let ticks = 0;
    while (hen.tumble && ticks++ < 1000) {
      physics.step();
      hen.observe(() => 0);
    }
    const henWent = Math.hypot(hen.feet().x - at.x, hen.feet().z - at.z);
    hen.dispose();

    const chicks = createChicks([at]);
    const rolls = createChickRolls(scene);
    expect(rolls.step(chicks, [car()])).toEqual([0]);
    expect(chicks[0]!.state).toBe("rolling");
    expect(chickStep(chicks, at, [], 1 / 60)).toEqual([]); // the physics has it, not the line
    expect(rolls.step(chicks, [car()])).toEqual([]); // rolling, it can't be hit again
    let turned = false;
    for (ticks = 0; chicks[0]!.state === "rolling" && ticks < 1000; ticks++) {
      physics.step();
      rolls.step(chicks, []);
      turned ||= Math.abs(chicks[0]!.turn?.[3] ?? 1) < 0.9;
    }
    const chickWent = Math.hypot(chicks[0]!.x - at.x, chicks[0]!.z - at.z);
    expect(turned).toBe(true);
    expect(chickWent).toBeGreaterThan(henWent * 1.5);
    expect(chicks[0]).toMatchObject({ state: "scattered", turn: undefined });
    expect(scene.getMeshByName("chick 0 ball")).toBeNull();

    rolls.start(chicks, 0, { x: 1, y: 0, z: 0 });
    rolls.dispose();
    expect(scene.getMeshByName("chick 0 ball")).toBeNull();
    dispose();
  });

  it("is drawn turned as its ball, its middle on the ball's centre, and upright again after", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const models = createChickModels(scene, { paint: (name: string) => new StandardMaterial(name, scene) } as unknown as Looks, 1);
    const chick = { x: 1, y: 0, z: 2, state: "rolling" as const, turn: [1, 0, 0, 0] as const }; // upside down
    models.update([chick], 16);
    const node = scene.getTransformNodeByName("chick 0")!;
    expect(node.position.y).toBeCloseTo(0.07 + 0.065);
    models.update([{ x: 1, y: 0, z: 2, state: "scattered" }], 16);
    expect(node.rotationQuaternion).toBeNull();
    expect(node.position.y).toBeCloseTo(0);
    models.dispose();
    dispose();
  });
});
