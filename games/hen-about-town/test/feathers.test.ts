import { describe, expect, it } from "vitest";
import { LEVELS } from "../src/levels";
import { FEATHER, createFeathers, featherLift, featherStep, notGrass, release } from "../src/sim/feathers";
import { BOXES, MILL_ROAD, type Vec3 } from "../src/sim/layout";
import type { Vehicle } from "../src/sim/traffic";

const spot = { x: 10, y: 0, z: -15 };
const at = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
/** Ticks till it's down, at most a minute. */
function settle(f: ReturnType<typeof createFeathers>, vehicles: Vehicle[] = []) {
  for (let i = 0; i < 3600 && f.list[0]!.state === "floating"; i++) featherStep(f, at(99, 99), true, false, vehicles, 1 / 60);
  return f.list[0]!;
}

describe("a feather", () => {
  it("is picked up with an empty beak, and not with a full one", () => {
    const f = createFeathers([spot]);
    expect(featherStep(f, at(10.5, -15), true, true, [], 1 / 60)).toBeUndefined(); // carrying something
    expect(featherStep(f, at(12, -15), true, false, [], 1 / 60)).toBeUndefined(); // out of reach
    expect(featherStep(f, at(10.5, -15), true, false, [], 1 / 60)).toBe("featherTaken");
    expect(f).toMatchObject({ held: 0, list: [{ state: "held" }] });
  });

  it("doubles a flap's height, and is spent when she lands from that flight", () => {
    const f = createFeathers([spot]);
    expect(featherLift(f)).toBe(1);
    featherStep(f, spot, true, false, [], 1 / 60);
    featherStep(f, spot, true, false, [], 1 / 60); // standing about with it: nothing happens
    expect(featherLift(f) ** 2).toBeCloseTo(FEATHER.lift); // height goes as speed squared
    expect(featherStep(f, spot, true, false, [], 1 / 60)).toBeUndefined(); // still on the ground the tick she flaps
    expect(featherStep(f, at(10, -15, 2), false, false, [], 1 / 60)).toBeUndefined();
    expect(featherStep(f, at(11, -15), true, false, [], 1 / 60)).toBe("featherSpent");
    expect(f).toMatchObject({ held: undefined, flown: false, aloft: false, list: [{ state: "floating", x: 11 }] });
    expect(f.list[0]!.y).toBeCloseTo(0.5, 1); // from just above her
  });

  it("floats down onto grass, and waits a moment before it can be taken again", () => {
    const f = createFeathers([spot]);
    featherStep(f, spot, true, false, [], 1 / 60);
    release(f, at(10, -15));
    release(f, at(0, 0)); // nothing held: nothing happens
    for (let i = 0; i < 30; i++) featherStep(f, at(10, -15), true, false, [], 1 / 60);
    expect(f.list[0]!.y).toBeLessThan(0.5);
    expect(settle(f)).toMatchObject({ state: "lying", x: 10, y: 0, z: -15 });
    expect(featherStep(f, at(10, -15), true, false, [], 1 / 60)).toBeUndefined(); // too soon
    for (let i = 0; i < FEATHER.wait * 60; i++) featherStep(f, at(99, 99), true, false, [], 1 / 60);
    expect(featherStep(f, at(10, -15), true, false, [], 1 / 60)).toBe("featherTaken");
  });

  it("drifts off a roof, the road and a vehicle till it's over grass", () => {
    for (const [x, z] of [[-20, 18], [0, 0], [10, MILL_ROAD.z1 - 1]] as const) {
      const truck: Vehicle = { id: 1, lane: 1, kind: "truck", t: -10, v: 0, attentive: true, honked: false, paint: 0 };
      const f = createFeathers([spot]);
      featherStep(f, spot, true, false, [], 1 / 60);
      release(f, at(x, z, 4));
      const down = settle(f, [truck]);
      expect(down.state).toBe("lying");
      expect(notGrass(down.x, down.z, [truck])).toBeUndefined();
      expect(Math.hypot(down.x - x, down.z - z)).toBeGreaterThan(0.5);
    }
  });

  it("comes back where it was put if it drifts out of town", () => {
    const f = createFeathers([spot]);
    featherStep(f, spot, true, false, [], 1 / 60);
    release(f, at(60.5, -20, 2)); // over the town's edge
    expect(settle(f)).toMatchObject({ state: "lying", x: 10, z: -15 });
  });

  it("is knocked from her beak by a bump, and a vehicle's roof is no grass", () => {
    const car: Vehicle = { id: 2, lane: 0, kind: "car", t: 20, v: 0, attentive: true, honked: false, paint: 0 };
    expect(notGrass(20, MILL_ROAD.z0 + 1.75, [car])).toMatchObject({ top: 1.5 });
    expect(notGrass(10, -15, [])).toBeUndefined();
  });
});

describe("every level", () => {
  it("puts its chicks, feathers and items' spots on open ground: grass or a sidewalk, not a road, a house, the pond", () => {
    const open = BOXES.filter((b) => b.kind !== "sidewalk");
    for (const level of LEVELS) {
      const spots = [...level.chicks, ...(level.feathers ?? []), ...level.items.flatMap((i) => [i.from, i.to].flatMap((s) => (typeof s === "string" ? [] : Array.isArray(s) ? s : [s])))];
      for (const s of spots) expect(notGrass(s.x, s.z, [], open), `${s.x}, ${s.z}`).toBeUndefined();
    }
  });
});
