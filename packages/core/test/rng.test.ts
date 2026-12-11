import { describe, expect, it } from "vitest";
import { createRng } from "../src";

const take = <T>(n: number, f: () => T): T[] => Array.from({ length: n }, f);

describe("createRng", () => {
  it("gives the same sequence for the same seed", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect(take(100, a.next)).toEqual(take(100, b.next));
  });

  it("gives different sequences for different seeds", () => {
    expect(take(5, createRng(1).next)).not.toEqual(take(5, createRng(2).next));
  });

  it("keeps a fixed golden sequence, so replays and saved seeds stay valid", () => {
    // If this fails, the algorithm changed: every recorded replay and seed-based level breaks.
    expect(take(4, createRng(12345).next)).toMatchInlineSnapshot(`
      [
        0.9797282677609473,
        0.3067522644996643,
        0.484205421525985,
        0.817934412509203,
      ]
    `);
  });

  it("continues the exact sequence from getState()", () => {
    const original = createRng(7);
    take(10, original.next);
    const resumed = createRng(original.getState());
    expect(take(20, resumed.next)).toEqual(take(20, original.next));
  });

  it("returns floats in [0, 1) with a sane spread", () => {
    const values = take(10_000, createRng(99).next);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it("int(min, max) stays in [min, max) and reaches both ends", () => {
    const rng = createRng(3);
    const values = new Set(take(1_000, () => rng.int(-2, 3)));
    expect([...values].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2]);
  });

  it("range(min, max) stays in [min, max)", () => {
    const rng = createRng(5);
    for (const v of take(1_000, () => rng.range(10, 20))) {
      expect(v).toBeGreaterThanOrEqual(10);
      expect(v).toBeLessThan(20);
    }
  });

  it("pick() returns every element eventually", () => {
    const rng = createRng(11);
    const picks = new Set(take(200, () => rng.pick(["a", "b", "c"] as const)));
    expect(picks).toEqual(new Set(["a", "b", "c"]));
  });

  it.each([
    [1.5, 3],
    [3, 3],
    [4, 3],
  ])("int(%s, %s) throws for non-integers or an empty range", (min, max) => {
    expect(() => createRng(1).int(min, max)).toThrow(RangeError);
  });

  it.each([
    [3, 3],
    [Number.NaN, 1],
  ])("range(%s, %s) throws for an empty or invalid range", (min, max) => {
    expect(() => createRng(1).range(min, max)).toThrow(RangeError);
  });

  it("pick() throws on an empty array", () => {
    expect(() => createRng(1).pick([])).toThrow(RangeError);
  });
});
