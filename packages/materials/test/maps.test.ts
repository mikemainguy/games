import { describe, expect, it } from "vitest";
import { clamp01, heightAt, mix, mixRgb, normalMap, ormMap, paint, sampleHeight, scaleRgb, smoothstep, valueAt } from "../src/maps";

describe("maps", () => {
  it("paints RGBA bytes at pixel centres, clamped, alpha defaulting to 1", () => {
    const map = paint(2, (u, v) => [u, v, 2]);
    expect(Array.from(map.data)).toEqual([64, 64, 255, 255, 191, 64, 255, 255, 64, 191, 255, 255, 191, 191, 255, 255]);
    expect(paint(1, () => [0, 0, 0, 0.5]).data[3]).toBe(128);
  });

  it("samples height fields and reads them back with wrapping", () => {
    const f = sampleHeight(4, (u, v) => u + 10 * v);
    expect(heightAt(f, 0, 0)).toBeCloseTo(0.125 + 1.25);
    expect(heightAt(f, -1, 4)).toBe(heightAt(f, 3, 0));
    expect(valueAt(f, 0.99, 0.01)).toBe(heightAt(f, 3, 0));
  });

  it("makes a flat normal from flat height, and tilts away from a slope", () => {
    const flat = normalMap(sampleHeight(4, () => 0.5), 1);
    expect(Array.from(flat.data.slice(0, 4))).toEqual([128, 128, 255, 255]);
    // A ramp rising along u (wrapping at the edge) tilts interior normals towards -x.
    const ramp = normalMap(sampleHeight(8, (u) => u), 0.1);
    const i = (2 * 8 + 4) * 4;
    expect(ramp.data[i]).toBeLessThan(128);
    expect(ramp.data[i + 1]).toBe(128);
  });

  it("packs occlusion, roughness and metal", () => {
    expect(Array.from(ormMap(1, () => [1, 0.5, 0]).data)).toEqual([255, 128, 0, 255]);
  });

  it("has small colour helpers", () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
    expect(mix(2, 4, 0.5)).toBe(3);
    expect(mixRgb([0, 0, 0], [1, 1, 1], 0.25)).toEqual([0.25, 0.25, 0.25]);
    expect(scaleRgb([1, 0.5, 0], 2)).toEqual([2, 1, 0]);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(0, 1, -3)).toBe(0);
  });
});
