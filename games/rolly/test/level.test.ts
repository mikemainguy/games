import { describe, expect, it } from "vitest";
import { cellAt, cellCenter, parseLevel, reachable } from "../src/sim/level";
import { LEVELS } from "../src/sim/levels";
import { BALL_RADIUS, FALL_Y, hasFallen, isGrounded, touchesCoin } from "../src/sim/rules";
import { clampInput, isIdle } from "../src/sim/input";

describe("level", () => {
  it("parses the layout with the first line as the far row, and letters as coins", () => {
    const level = parseLevel("t", ["b.", "0c"], { col: 0, row: 0 });
    expect(level.cells.map((c) => [c.col, c.row, c.height])).toEqual([[0, 0, 0], [1, 0, 2], [0, 1, 1]]);
    expect(level.coins.map((c) => [c.col, c.row])).toEqual([[1, 0], [0, 1]]);
    expect(level.name).toBe("t");
    expect(level.at(1, 1)).toBeUndefined();
    expect(level.at(5, 0)).toBeUndefined();
  });

  it.each([
    [["0", "00"], { col: 0, row: 0 }, /columns/],
    [["0x"], { col: 0, row: 0 }, /unknown character/],
    [["0."], { col: 1, row: 0 }, /start/],
    [["a0"], { col: 0, row: 0 }, /coin on its start/],
  ])("rejects a bad layout %j", (layout, start, message) => {
    expect(() => parseLevel("bad", layout, start)).toThrow(message);
  });

  it.each(LEVELS.map((level) => [level.name, level] as const))("%s: every coin can be reached from the start", (_name, level) => {
    const reach = reachable(level, level.start);
    expect(level.coins.length).toBeGreaterThan(0);
    for (const coin of level.coins) expect(reach.has(coin), `coin at ${coin.col},${coin.row}`).toBe(true);
  });

  it("gets harder: each level is bigger or higher, with more coins", () => {
    const sizes = LEVELS.map((l) => [l.cells.length, Math.max(...l.cells.map((c) => c.height)), l.coins.length]);
    for (let i = 1; i < sizes.length; i++) {
      expect(sizes[i]![1]! >= sizes[i - 1]![1]! && sizes[i]![2]! > sizes[i - 1]![2]!, JSON.stringify(sizes)).toBe(true);
    }
  });

  it("can leap a one-block hole to a block no higher, but not climb two tiers", () => {
    const leap = parseLevel("t", ["1.1.2"], { col: 0, row: 0 });
    expect([...reachable(leap, leap.start).keys()].map((c) => c.col)).toEqual([0, 2]);
    const level = parseLevel("t", ["02"], { col: 0, row: 0 });
    expect(reachable(level, level.start).size).toBe(1);
  });

  it.each(LEVELS.map((level) => [level.name, level] as const))("%s: cell centres and world points map to each other", (_name, level) => {
    for (const cell of level.cells) {
      const { x, z } = cellCenter(level, cell);
      expect(cellAt(level, x, z)).toBe(cell);
      expect(cellAt(level, x + 0.99, z - 0.99)).toBe(cell);
    }
    expect(cellAt(level, 100, 0)).toBeUndefined();
  });
});

describe("rules", () => {
  it("counts a fall only below FALL_Y", () => {
    expect(hasFallen(FALL_Y - 0.01)).toBe(true);
    expect(hasFallen(FALL_Y)).toBe(false);
  });

  it("is grounded only when resting on the block below", () => {
    expect(isGrounded(1 + BALL_RADIUS, 1)).toBe(true);
    expect(isGrounded(1 + BALL_RADIUS + 0.5, 1)).toBe(false);
    expect(isGrounded(BALL_RADIUS, undefined)).toBe(false);
    expect(isGrounded(BALL_RADIUS, 1)).toBe(false);
  });

  it("takes a coin within the pickup distance in 3D", () => {
    expect(touchesCoin({ x: 0, y: 0.4, z: 0 }, { x: 0.5, y: 0.6, z: 0.5 })).toBe(true);
    expect(touchesCoin({ x: 0, y: 0.4, z: 0 }, { x: 0, y: 1.6, z: 0 })).toBe(false);
  });
});

describe("input", () => {
  it("limits each axis to [-1, 1], zeroes junk and coerces jump", () => {
    expect(clampInput({ x: 5, z: -3, jump: true })).toEqual({ x: 1, z: -1, jump: true });
    expect(clampInput({ x: 0.5, z: Number.NaN, jump: 1 as unknown as boolean })).toEqual({ x: 0.5, z: 0, jump: false });
  });

  it("caps the tilt at 30° in any direction and drops junk or zero tilt", () => {
    const steep = clampInput({ x: 0, z: 0, jump: false, tilt: { x: 3, z: 4 } }).tilt!;
    expect(Math.hypot(steep.x, steep.z)).toBeCloseTo(0.5);
    expect(steep.x / steep.z).toBeCloseTo(0.75);
    expect(clampInput({ x: 0, z: 0, jump: false, tilt: { x: 0.1, z: Number.NaN } }).tilt).toEqual({ x: 0.1, z: 0 });
    expect(clampInput({ x: 0, z: 0, jump: false, tilt: { x: 0, z: 0 } }).tilt).toBeUndefined();
  });

  it("is idle only with no push, no jump and no tilt", () => {
    expect(isIdle({ x: 0, z: 0, jump: false, tilt: { x: 0, z: 0 } })).toBe(true);
    expect(isIdle({ x: 0, z: 0, jump: false, tilt: { x: 0, z: 0.1 } })).toBe(false);
    expect(isIdle({ x: 0, z: 0, jump: false })).toBe(true);
    expect(isIdle({ x: 0, z: 0, jump: true })).toBe(false);
    expect(isIdle({ x: 0.1, z: 0, jump: false })).toBe(false);
  });
});
