import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createElf } from "../src/sim/elf";
import { clampInput } from "../src/sim/input";
import { shell } from "../src/sim/kit";
import { createLoad } from "../src/sim/loads";

describe("input", () => {
  it("clamps each axis and drops what isn't a number", () => {
    expect(clampInput({ x: 3, z: Number.NaN, jump: true, grab: false })).toEqual({ x: 1, z: 0, jump: true, grab: false });
    expect(clampInput({ x: -0.5, z: -9, jump: false, grab: true })).toEqual({ x: -0.5, z: -1, jump: false, grab: true });
  });
});

describe("a room's shell", () => {
  it("builds round doorways at the wall's very ends and full height", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const parts = shell(scene, { width: 6, depth: 4, height: 3, doorways: [{ x0: 2, x1: 3.3, height: 3 }, { x0: -3.3, x1: -2, height: 2 }] });
    const names = parts.map((p) => p.mesh.name);
    expect(names.filter((n) => n === "lintel")).toHaveLength(1); // the full-height doorway has none
    expect(names.filter((n) => n === "back wall")).toHaveLength(1); // only between the two doorways
    expect(names).toContain("front glass");
    for (const p of parts) p.dispose();
    dispose();
  });
});

describe("ice", () => {
  it("melts four times as fast beside a heater, and is gone below a puddle", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const ice = createLoad(scene, { name: "ice", kind: "ice", at: { x: 0, y: 0.5, z: 0 }, mass: 10, size: 0.5 });
    const cold = createLoad(scene, { name: "cold ice", kind: "ice", at: { x: 5, y: 0.5, z: 0 }, mass: 10, size: 0.5 });
    // No floor here: the heater keeps beside the ice as it falls.
    const heaters = [ice.node.position];
    runTicks(600, () => {
      physics.step();
      for (const l of [ice, cold]) l.update(1 / 60, { heaters, snow: [], held: false });
    });
    expect(10 - ice.mass).toBeCloseTo(4 * (10 - cold.mass), 1);
    expect(ice.size).toBeLessThan(0.5);
    runTicks(1200, () => ice.update(1 / 60, { heaters, snow: [], held: false }));
    expect(ice.gone).toBe(true);
    ice.update(1 / 60, { heaters, snow: [], held: false }); // nothing more happens once it's gone
    for (const l of [ice, cold]) l.dispose();
    dispose();
  });

  it("slips out of the elf's hands when it melts away", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const elf = createElf(scene, { x: 0, y: 0, z: 0 });
    const ice = createLoad(scene, { name: "ice", kind: "ice", at: { x: 0.6, y: 0.25, z: 0 }, mass: 0.6, size: 0.3 });
    runTicks(30, () => physics.step());
    elf.act({ x: 0, z: 0, jump: false, grab: true }, [ice]);
    physics.step();
    expect(elf.holding).toBe(ice);
    runTicks(60 * 2, () => {
      elf.act({ x: 0, z: 0, jump: false, grab: false }, [ice]);
      physics.step();
      ice.update(1 / 60, { heaters: [], snow: [], held: true });
    });
    expect(ice.gone).toBe(true);
    elf.act({ x: 0, z: 0, jump: false, grab: false }, [ice]);
    expect(elf.holding).toBeUndefined();
    elf.dispose();
    ice.dispose();
    dispose();
  });
});
