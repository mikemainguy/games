import { createRng } from "@g/core";
import { describe, expect, it } from "vitest";
import { BAG, SHAPE_NAMES, createShapeBag } from "../src/sim/bag";
import { IDLE, clampInput } from "../src/sim/input";
import {
  DROPPER_REACH,
  DROPPER_SPEED,
  DROP_CLEARANCE,
  FALL_Y,
  PLATFORM_TOP,
  SETTLE_LIMIT_TICKS,
  SETTLE_TICKS,
  SPRING,
  dropperY,
  hasFallen,
  isSettled,
  moveDropper,
  quietTicks,
  springTorque,
  stackMoment,
  tiltDegrees,
  toCentimetres,
  towerHeight,
} from "../src/sim/rules";
import { SHAPES, wedgeCorners } from "../src/sim/shapes";

describe("shape bag", () => {
  it("deals every shape of a bag before refilling, in a seeded order", () => {
    const bag = createShapeBag(createRng(1));
    const first = Array.from({ length: BAG.length }, () => bag.next());
    expect([...first].sort()).toEqual([...BAG].sort());
    const again = createShapeBag(createRng(1));
    expect(Array.from({ length: BAG.length }, () => again.next())).toEqual(first);
    const other = createShapeBag(createRng(2));
    expect(Array.from({ length: BAG.length }, () => other.next())).not.toEqual(first);
  });

  it("never deals a one-copy shape more than twice in a row", () => {
    const bag = createShapeBag(createRng(9));
    const dealt = Array.from({ length: 700 }, () => bag.next());
    for (const shape of ["plank", "ell", "wedge"]) {
      expect(dealt.join(" ")).not.toContain(`${shape} ${shape} ${shape}`);
    }
    for (const shape of SHAPE_NAMES) expect(dealt).toContain(shape);
  });
});

describe("shapes", () => {
  it("weigh their volume and hang by their middle", () => {
    expect(SHAPES.cube.mass).toBe(1);
    expect(SHAPES.slab.mass).toBeCloseTo(1.6);
    expect(SHAPES.ell.mass).toBeCloseTo(1.28 + 0.512);
    expect(SHAPES.wedge.mass).toBeCloseTo(0.8);
    for (const spec of Object.values(SHAPES)) {
      const ys = spec.wedge
        ? wedgeCorners(spec.wedge).map(([, y]) => y)
        : spec.parts.flatMap(({ size: [, h], at: [, y] }) => [y - h / 2, y + h / 2]);
      expect(Math.min(...ys)).toBeCloseTo(-spec.halfHeight);
      expect(Math.max(...ys)).toBeCloseTo(spec.halfHeight);
    }
  });

  it("gives the wedge six corners, square at the bottom left", () => {
    const corners = wedgeCorners({ width: 2, height: 1, depth: 1 });
    expect(corners).toHaveLength(6);
    expect(corners).toContainEqual([-1, 0.5, 0.5]);
    expect(corners).not.toContainEqual([1, 0.5, 0.5]);
  });
});

describe("rules", () => {
  it("counts a fall only below FALL_Y", () => {
    expect(hasFallen(FALL_Y - 0.01)).toBe(true);
    expect(hasFallen(FALL_Y)).toBe(false);
  });

  it("moves the dropper at its speed and keeps it within reach", () => {
    expect(moveDropper({ x: 0, z: 0 }, { x: 1, z: -1 })).toEqual({ x: DROPPER_SPEED, z: -DROPPER_SPEED });
    const out = moveDropper({ x: DROPPER_REACH, z: 0 }, { x: 1, z: 1 });
    expect(Math.hypot(out.x, out.z)).toBeCloseTo(DROPPER_REACH);
    expect(out.z).toBeGreaterThan(0);
  });

  it("hangs the block clear of the tower, or of the platform when it is empty", () => {
    expect(dropperY(0, 0.5)).toBeCloseTo(PLATFORM_TOP + DROP_CLEARANCE + 0.5);
    expect(dropperY(3, 0.2)).toBeCloseTo(3 + DROP_CLEARANCE + 0.2);
  });

  it("settles after enough quiet ticks in a row, or at the time limit", () => {
    let quiet = 0;
    for (let i = 0; i < SETTLE_TICKS; i++) quiet = quietTicks(quiet, 0.01, 0.01);
    expect(isSettled(quiet, SETTLE_TICKS)).toBe(true);
    expect(quietTicks(quiet, 1, 0)).toBe(0);
    expect(quietTicks(quiet, 0, 1)).toBe(0);
    expect(isSettled(0, SETTLE_LIMIT_TICKS - 1)).toBe(false);
    expect(isSettled(0, SETTLE_LIMIT_TICKS)).toBe(true);
  });

  it("measures the tower from the platform's top, never below zero", () => {
    expect(towerHeight([])).toBe(0);
    expect(towerHeight([PLATFORM_TOP + 1, PLATFORM_TOP + 2.5])).toBeCloseTo(2.5);
    expect(towerHeight([-2])).toBe(0);
    expect(toCentimetres(2.345)).toBe(235);
  });

  it("weighs the stack above the pivot only", () => {
    expect(stackMoment([{ mass: 2, y: 3 }, { mass: 1, y: -1 }])).toBeCloseTo(2 * 9.81 * 3);
  });

  it("pulls the platform back to level and damps its spin", () => {
    const tipped = { x: Math.sin(0.2), y: Math.cos(0.2), z: 0 }; // tipped toward +x
    const torque = springTorque(tipped, { x: 0, y: 0, z: 0 }, 0);
    expect(torque.z).toBeCloseTo(SPRING * Math.sin(0.2));
    expect(torque.x).toBeCloseTo(0);
    expect(springTorque(tipped, { x: 0, y: 0, z: 0 }, 100).z).toBeGreaterThan(torque.z);
    expect(springTorque({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: -1 }, 0)).toEqual({ x: expect.any(Number), y: 0, z: expect.any(Number) });
    const damped = springTorque({ x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: -1 }, 0);
    expect(damped.x).toBeLessThan(0);
    expect(damped.z).toBeGreaterThan(0);
    expect(tiltDegrees(1)).toBe(0);
    expect(tiltDegrees(Math.cos(Math.PI / 6))).toBeCloseTo(30);
    expect(tiltDegrees(2)).toBe(0);
  });
});

describe("clampInput", () => {
  it("limits each axis to [-1, 1] and zeroes junk", () => {
    expect(clampInput({ x: 5, z: -3, turn: 1, drop: true })).toEqual({ x: 1, z: -1, turn: 1, drop: true });
    expect(clampInput({ x: 0.5, z: Number.NaN, turn: 3 as never, drop: "yes" as never })).toEqual({ ...IDLE, x: 0.5 });
  });
});
