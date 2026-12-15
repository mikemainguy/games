import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { LEVEL } from "../src/levels";
import { createWorld } from "../src/sim/world";
import { at, levelPlan, livePlan, spotText } from "../src/view/mapPlan";

describe("the dev town map's plan", () => {
  it("has the town and every placement the level makes, labelled with its x, z", () => {
    const plan = levelPlan();
    expect(plan.areas.filter((a) => a.kind === "road")).toHaveLength(2);
    expect(plan.areas.filter((a) => a.kind === "building").map((a) => a.label)).toEqual(LEVEL.buildings.map((b) => b.name));
    expect(plan.areas.some((a) => a.kind === "bound")).toBe(false);
    const kinds = (k: string) => plan.marks.filter((m) => m.kind === k);
    expect(kinds("character")).toHaveLength(LEVEL.characters.length);
    expect(kinds("chick")).toHaveLength(LEVEL.chicks.length);
    expect(kinds("feather")).toHaveLength(LEVEL.feathers!.length);
    expect(kinds("tree")).toHaveLength(LEVEL.trees!.length);
    expect(kinds("tree").every((m) => m.ring! > 0)).toBe(true);
    expect(kinds("item-from").map((m) => m.label)).toEqual(["mug 1? (8, -16)", "mug 2? (-24, -12)", "mug 3? (6, -30)"]);
    expect(kinds("character").find((m) => m.label.startsWith("Billy"))).toMatchObject({ ring: 12, label: "Billy (16, -20)" });
    expect(kinds("start")[0]).toMatchObject({ x: LEVEL.start.x, z: LEVEL.start.z });
  });

  it("knows where things are now, and the traffic", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const plan = livePlan(world);
    expect(plan.marks[0]).toMatchObject({ kind: "now-hen", label: "Mabel (-10, -15)" });
    expect(plan.marks.filter((m) => m.kind === "now-chick")).toHaveLength(LEVEL.chicks.length);
    expect(plan.marks.find((m) => m.label.startsWith("letter"))).toMatchObject({ label: "letter (carried)", x: -10 });
    expect(plan.marks.some((m) => m.kind === "now-wanderer")).toBe(true);
    expect(plan.areas.length).toBe(world.vehicles.length);
    world.dispose();
    dispose();
  });

  it("writes spots as a level file has them", () => {
    expect(at({ x: 12.34, z: -3 })).toBe("(12.3, -3)");
    expect(spotText(12.3, -3.2)).toBe("{ x: 12.5, z: -3 }");
  });
});
