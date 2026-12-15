import { BUILDING_KINDS } from "../src/levels/buildingKinds";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { LEVELS } from "../src/levels";
import { FEATHER, type Feathers, away, createFeathers, featherLift, featherStep, notGrass, release } from "../src/sim/feathers";
import { BOXES, MILL_ROAD, type Vec3 } from "../src/sim/layout";
import type { Vehicle } from "../src/sim/traffic";
import { createWorld } from "../src/sim/world";
import { SETTINGS } from "../src/settings";

const spot = { x: 10, y: 0, z: -15 };
const at = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });
const tick = (f: Feathers, feet: Vec3, grounded = true, beakFull = false) => featherStep(f, feet, grounded, beakFull, 1 / 60);

describe("a feather's rules", () => {
  it("is picked up with an empty beak, and not with a full one", () => {
    const f = createFeathers([spot]);
    expect(tick(f, at(10.5, -15), true, true)).toBeUndefined(); // carrying something
    expect(tick(f, at(12, -15))).toBeUndefined(); // out of reach
    expect(tick(f, at(10.5, -15))).toBe("featherTaken");
    expect(f).toMatchObject({ held: 0, list: [{ state: "held" }] });
  });

  it("doubles a flap's height, and is spent when she lands from that flight", () => {
    const f = createFeathers([spot]);
    expect(featherLift(f)).toBe(1);
    tick(f, spot);
    tick(f, spot); // standing about with it: nothing happens
    expect(featherLift(f) ** 2).toBeCloseTo(FEATHER.lift); // height goes as speed squared
    expect(tick(f, spot)).toBeUndefined(); // still on the ground the tick she flaps
    expect(tick(f, at(10, -15, 2), false)).toBeUndefined();
    expect(tick(f, at(11, -15))).toBe("featherSpent");
    expect(f).toMatchObject({ held: undefined, flown: false, aloft: false, list: [{ state: "floating", x: 11, y: 0.5 }] });
  });

  it("waits a moment after she's spent it before it can be taken again", () => {
    const f = createFeathers([spot]);
    tick(f, spot);
    release(f, at(10, -15));
    release(f, at(0, 0)); // nothing held: nothing happens
    f.list[0]!.state = "lying";
    expect(tick(f, at(10, -15))).toBeUndefined(); // too soon
    for (let i = 0; i < FEATHER.wait * 60; i++) tick(f, at(99, 99));
    expect(tick(f, at(10, -15))).toBe("featherTaken");
  });

  it("knows grass from roofs, roads, sidewalks and vehicles, and the shortest way off them", () => {
    const car: Vehicle = { id: 2, lane: 0, kind: "car", t: 20, v: 0, attentive: true, honked: false, paint: 0 };
    expect(notGrass(20, MILL_ROAD.z0 + 1.75, [car])).toMatchObject({ top: 1.5 });
    expect(notGrass(-20, 18, [])).toMatchObject({ kind: "building", top: BUILDING_KINDS.store.h }); // Barnaby's store, as high as it stands
    expect(notGrass(0, MILL_ROAD.z0 - 1, [])).toMatchObject({ kind: "sidewalk" });
    expect(notGrass(10, -15, [])).toBeUndefined();
    expect(away({ x0: 0, x1: 10, z0: 0, z1: 2, top: 0 }, 5, 1.5)).toEqual({ x: 0, z: 1 });
  });
});

/** A day's world with a feather let go at `from`, stepped till it lies still (at most a minute): where, and how long. */
async function drop(from: Vec3) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed: 1 });
  const feathers = world.feathers as Feathers;
  feathers.held = 0;
  release(feathers, { ...from, y: from.y - 0.5 });
  let ticks = 0;
  let lowest = Infinity;
  for (; ticks < 3600 && feathers.list[0]!.state === "floating"; ticks++) {
    world.step(ticks, { x: 0, z: 0, flap: false });
    lowest = Math.min(lowest, feathers.list[0]!.y);
  }
  const f = { ...feathers.list[0]! };
  world.dispose();
  dispose();
  return { f, ticks, lowest };
}

describe("a feather floating down, in the plugin's air", () => {
  it("falls far slower than a stone, downwind, and lies on the grass", async () => {
    const { f, ticks } = await drop(at(10, -15, 3));
    expect(f.state).toBe("lying");
    expect(ticks / 60).toBeGreaterThan(2); // 3 m: a stone takes 0.8 s
    expect(f.x).toBeGreaterThan(10); // the breeze blows east
    expect(notGrass(f.x, f.z, [], BOXES)).toBeUndefined();
    expect(SETTINGS.air.wind.x).toBeGreaterThan(0);
  });

  it("slides off a roof, and gusts off the road, to grass", async () => {
    for (const from of [at(-20, 18, 9), at(10, 0, 2), at(0, MILL_ROAD.z1 + 0.9, 1)]) {
      const { f, lowest } = await drop(from);
      expect(f.state).toBe("lying");
      expect(notGrass(f.x, f.z, [])).toBeUndefined();
      if (from.z === 18) expect(lowest).toBeGreaterThan(-0.1); // it never fell through
    }
  });

  it("goes back where it was put if it floats out of town", async () => {
    const { f } = await drop(at(60.5, -20, 2));
    expect(f).toMatchObject({ state: "lying", x: LEVELS[0]!.feathers![0]!.x, z: LEVELS[0]!.feathers![0]!.z });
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
