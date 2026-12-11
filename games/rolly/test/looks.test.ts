import { describe, expect, it } from "vitest";
import { CORNER } from "../src/sim/heights";
import { MAX_SPIN, MIN_SPIN, coinSpin } from "../src/view/spin";
import { MAX_CORNER, MIN_CORNER, cornerFromUrl } from "../src/view/tuning";

describe("coin spin", () => {
  const spins = Array.from({ length: 12 }, (_, i) => coinSpin(i));

  it("turns coins both ways, within the speed range", () => {
    expect(spins.filter((s) => s > 0).length).toBe(6);
    for (const s of spins) {
      expect(Math.abs(s)).toBeGreaterThanOrEqual(MIN_SPIN);
      expect(Math.abs(s)).toBeLessThanOrEqual(MAX_SPIN);
    }
  });

  it("gives neighbouring coins clearly different speeds, the same every time", () => {
    for (let i = 1; i < spins.length; i++) expect(Math.abs(Math.abs(spins[i]!) - Math.abs(spins[i - 1]!))).toBeGreaterThan(0.0005);
    expect(coinSpin(3)).toBe(spins[3]);
  });
});

describe("corner radius from the URL", () => {
  it("reads ?corner=, clamped to what the terrain can build", () => {
    expect(cornerFromUrl("?corner=0.7")).toBe(0.7);
    expect(cornerFromUrl("?corner=0")).toBe(MIN_CORNER); // at least the edge rounding
    expect(cornerFromUrl("?corner=5")).toBe(MAX_CORNER);
    expect(cornerFromUrl("?corner=-1")).toBe(MIN_CORNER);
  });

  it("falls back to the default when absent or not a number", () => {
    expect(cornerFromUrl("")).toBeUndefined();
    expect(cornerFromUrl("?corner=")).toBeUndefined();
    expect(cornerFromUrl("?corner=round")).toBeUndefined();
    expect(MAX_CORNER).toBeGreaterThan(CORNER);
  });
});
