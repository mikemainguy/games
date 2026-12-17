import { describe, expect, it } from "vitest";
import { clampInput } from "../src/sim/input";
import { FALL_Y, hasFallen, isOnPad } from "../src/sim/rules";

describe("rules", () => {
  it("counts a fall only below FALL_Y", () => {
    expect(hasFallen(FALL_Y - 0.01)).toBe(true);
    expect(hasFallen(FALL_Y)).toBe(false);
  });

  it("is on the pad within the radius and not airborne", () => {
    const pad = { x: 2, z: 3 };
    expect(isOnPad({ x: 2.5, y: 0.5, z: 3.5 }, pad, 1)).toBe(true);
    expect(isOnPad({ x: 3.1, y: 0.5, z: 3 }, pad, 1)).toBe(false);
    expect(isOnPad({ x: 2, y: 2, z: 3 }, pad, 1)).toBe(false);
  });
});

describe("clampInput", () => {
  it("limits each axis to [-1, 1] and zeroes junk", () => {
    expect(clampInput({ x: 5, z: -3 })).toEqual({ x: 1, z: -1 });
    expect(clampInput({ x: 0.5, z: Number.NaN })).toEqual({ x: 0.5, z: 0 });
  });
});
