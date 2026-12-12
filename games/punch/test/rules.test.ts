import { describe, expect, it } from "vitest";
import { IDLE, clampInput, isIdle } from "../src/sim/input";
import { ARENA_RADIUS, MEMORY_IDS, MOUNTAIN, PERCH_COUNT, createLayout, groundAt } from "../src/sim/layout";
import {
  GROOM_RADIUS,
  GROOM_TICKS,
  canGroom,
  groomedTrust,
  horizontalDistance,
  isGrounded,
  ringSlot,
  seekVelocity,
  steer,
  storyProgress,
} from "../src/sim/rules";

describe("input", () => {
  it("limits the walk to unit length, so diagonals are no faster, and zeroes junk", () => {
    const diagonal = clampInput({ x: 1, z: 1, jump: false, groom: false });
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(1, 9);
    expect(clampInput({ x: 0.3, z: Number.NaN, jump: 1 as never, groom: true })).toEqual({ x: 0.3, z: 0, jump: false, groom: true });
  });

  it("knows idle", () => {
    expect(isIdle(IDLE)).toBe(true);
    expect(isIdle({ ...IDLE, groom: true })).toBe(false);
    expect(isIdle({ ...IDLE, x: 0.1 })).toBe(false);
  });
});

describe("rules", () => {
  it("grooms only alongside, on the same level", () => {
    expect(canGroom(GROOM_RADIUS, 0.2)).toBe(true);
    expect(canGroom(GROOM_RADIUS + 0.01, 0)).toBe(false);
    expect(canGroom(0.5, 0.7)).toBe(false);
  });

  it("fills trust over GROOM_TICKS, up to 1", () => {
    let trust = 0;
    for (let i = 0; i < GROOM_TICKS; i++) trust = groomedTrust(trust);
    expect(trust).toBeCloseTo(1, 9);
    expect(groomedTrust(1)).toBe(1);
  });

  it("steers velocity by at most the given change", () => {
    expect(steer({ x: 0, z: 0 }, { x: 0.2, z: 0 }, 1)).toEqual({ x: 0.2, z: 0 });
    const big = steer({ x: 0, z: 0 }, { x: 3, z: 4 }, 1);
    expect(big.x).toBeCloseTo(0.6, 9);
    expect(big.z).toBeCloseTo(0.8, 9);
  });

  it("seeks at most maxSpeed, slows on arrival and stops inside the arrive radius", () => {
    expect(Math.hypot(...Object.values(seekVelocity({ x: 0, z: 0 }, { x: 10, z: 0 }, 3)))).toBeCloseTo(3, 9);
    expect(seekVelocity({ x: 0, z: 0 }, { x: 0.45, z: 0 }, 3).x).toBeCloseTo(0.5, 9);
    expect(seekVelocity({ x: 0, z: 0 }, { x: 0.1, z: 0.1 }, 3)).toEqual({ x: 0, z: 0 });
  });

  it("is grounded with feet on the ground and no vertical rush", () => {
    expect(isGrounded(1.05, 1, 0)).toBe(true);
    expect(isGrounded(1.2, 1, 0)).toBe(false);
    expect(isGrounded(1.0, 1, 5)).toBe(false);
  });

  it("spreads friends round a ring", () => {
    const slots = [0, 1, 2, 3, 4, 5].map((i) => ringSlot(i, 6));
    for (const s of slots) expect(Math.hypot(s.x, s.z)).toBeCloseTo(1.1, 9);
    expect(horizontalDistance(slots[0]!, slots[1]!)).toBeGreaterThan(1);
    expect(ringSlot(0, 0).z).toBeCloseTo(1.1, 9);
  });

  it("measures the story's progress by friends made, from 0 to 1", () => {
    expect([storyProgress(0, 6), storyProgress(3, 6), storyProgress(6, 6), storyProgress(9, 6), storyProgress(0, 0)]).toEqual([0, 0.5, 1, 1, 1]);
  });
});

describe("layout", () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])("keeps every rock clear of the mountain, the wall and each other (seed %i)", (seed) => {
    const { perches, homes, start } = createLayout(seed);
    expect(perches).toHaveLength(PERCH_COUNT);
    expect(homes).toHaveLength(PERCH_COUNT + 1);
    const base = MOUNTAIN[0]!;
    perches.forEach((p, i) => {
      expect(horizontalDistance(p, base)).toBeGreaterThan(p.radius + base.radius + 1);
      expect(Math.hypot(p.x, p.z) + p.radius).toBeLessThan(ARENA_RADIUS - 1);
      expect(p.top).toBeLessThan(1.2); // one jump from the ground
      for (const q of perches.slice(i + 1)) expect(horizontalDistance(p, q)).toBeGreaterThan(p.radius + q.radius + 0.8);
      expect(horizontalDistance(p, start)).toBeGreaterThan(p.radius + 1);
    });
    expect(groundAt(createLayout(seed), start.x, start.z)).toBe(0);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("places every memory spot where it says, inside the wall (seed %i)", (seed) => {
    const layout = createLayout(seed);
    expect(layout.memories.map((m) => m.id)).toEqual([...MEMORY_IDS]);
    for (const m of layout.memories) {
      expect(groundAt(layout, m.x, m.z)).toBe(m.y); // on the ground it claims: the summit, or clear ground
      expect(Math.hypot(m.x, m.z)).toBeLessThan(ARENA_RADIUS - 1);
    }
    expect(layout.memories[0]!.y).toBe(MOUNTAIN.at(-1)!.top);
  });

  it("is the same for a seed and different for another", () => {
    expect(createLayout(3)).toEqual(createLayout(3));
    expect(createLayout(3).perches).not.toEqual(createLayout(4).perches);
  });

  it("reads the ground height from the highest rock, padded for round bodies", () => {
    const layout = createLayout(1);
    expect(groundAt(layout, 0, 0)).toBe(3);
    expect(groundAt(layout, 1.7, 0)).toBe(2);
    expect(groundAt(layout, 1.3, 0)).toBe(2);
    expect(groundAt(layout, 1.3, 0, 0.2)).toBe(3);
    const perch = layout.perches[0]!;
    expect(groundAt(layout, perch.x, perch.z)).toBe(perch.top);
  });
});
