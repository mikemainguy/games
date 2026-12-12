import { describe, expect, it } from "vitest";
import { createNoise } from "../src/noise";

describe("createNoise", () => {
  it("is repeatable per seed and differs between seeds", () => {
    const a = createNoise(7);
    const b = createNoise(7);
    const c = createNoise(8);
    const sample = (n: typeof a) => [0.1, 0.4, 0.77].map((u) => n.fbm(u, 1 - u, { freq: 3 }));
    expect(sample(a)).toEqual(sample(b));
    expect(sample(a)).not.toEqual(sample(c));
    expect(a.worley(0.3, 0.6, 5)).toEqual(b.worley(0.3, 0.6, 5));
  });

  it("tiles: u = 0 meets u = 1 and v = 0 meets v = 1", () => {
    const n = createNoise(3);
    for (const t of [0.13, 0.5, 0.91]) {
      expect(n.simplex(0, t, 4)).toBeCloseTo(n.simplex(1, t, 4), 9);
      expect(n.fbm(t, 0, { freq: 2, stretch: 8 })).toBeCloseTo(n.fbm(t, 1, { freq: 2, stretch: 8 }), 9);
      expect(n.ridged(0, t, { freq: 3 })).toBeCloseTo(n.ridged(1, t, { freq: 3 }), 9);
      expect(n.worley(0.999999, t, 6).f1).toBeCloseTo(n.worley(0, t, 6).f1, 4);
    }
  });

  it("keeps values in range", () => {
    const n = createNoise(11);
    for (let i = 0; i < 200; i++) {
      const u = (i * 0.618) % 1;
      const v = (i * 0.414) % 1;
      expect(Math.abs(n.simplex(u, v, 5))).toBeLessThanOrEqual(1);
      expect(Math.abs(n.fbm(u, v, { freq: 2, octaves: 5, gain: 0.6 }))).toBeLessThanOrEqual(1);
      const r = n.ridged(u, v, { freq: 2 });
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThanOrEqual(1);
      const { f1, f2, id } = n.worley(u, v, 4);
      expect(f1).toBeLessThanOrEqual(f2);
      expect(id).toBeGreaterThanOrEqual(0);
      expect(id).toBeLessThan(1);
    }
  });
});
