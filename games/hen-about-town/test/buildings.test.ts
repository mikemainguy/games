import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { LEVEL, levelProblems } from "../src/levels";
import { BUILDING_KINDS } from "../src/levels/buildingKinds";
import { BOXES, buildingBox, groundAt } from "../src/sim/layout";
import { createWorld } from "../src/sim/world";

describe("the western buildings", () => {
  it("stand where the level puts them, their footprint turned with them", () => {
    const store = buildingBox({ name: "s", kind: "store", at: { x: 0, z: 0 } });
    const { w, d, h } = BUILDING_KINDS.store;
    expect(store).toMatchObject({ kind: "building", x1: w / 2, z1: d / 2, y1: h, model: { kind: "store", yaw: Math.PI } });
    expect(buildingBox({ name: "s", kind: "store", at: { x: 0, z: 0 }, facing: 90 })).toMatchObject({ x1: d / 2, z1: w / 2 });
    expect(BOXES.filter((b) => b.kind === "building")).toHaveLength(LEVEL.buildings.length);
    expect(groundAt(-20, 18)).toBeCloseTo(BUILDING_KINDS.store.h);
  });

  it("every kind has its hull, and stands on the ground", () => {
    for (const [kind, { w, d, h, hull }] of Object.entries(BUILDING_KINDS)) {
      expect(hull.length, kind).toBeGreaterThan(8);
      expect(Math.min(...hull.map((p) => p[1]!)), kind).toBeCloseTo(0, 1);
      expect(Math.max(...hull.map((p) => p[1]!)), kind).toBeCloseTo(h, 1);
      for (const [x, , z] of hull) expect(Math.abs(x!) <= w / 2 + 0.01 && Math.abs(z!) <= d / 2 + 0.01, kind).toBe(true);
    }
  });

  it("don't overlap each other, the roads, or anyone's spot", () => {
    expect(levelProblems(LEVEL)).toEqual([]);
  });

  it("are solid: their hull, not a box, so she lands on the roof as it is", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const church = world.boxes.find((b) => b.box.name === "the church")!;
    expect(church.mesh.physicsBody).toBeDefined();
    expect(church.mesh.getTotalVertices()).toBe(BUILDING_KINDS.church.hull.length);
    world.dispose();
    dispose();
  });
});
