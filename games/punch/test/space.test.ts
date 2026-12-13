import { describe, expect, it } from "vitest";
import { BODY_LENGTH, closestPoints, personalSpace as space, slide } from "../src/sim/space";

const personalSpace = (...args: Parameters<typeof space>) => space(...args).push;

const body = (x: number, z: number, vx = 0, vz = 0, y = 0, radius = 0.4) => ({
  feet: () => ({ x, y, z }),
  velocity: { x: vx, y: 0, z: vz },
  radius,
});

describe("personal space (sim)", () => {
  it("finds the closest points of two segments, or of points", () => {
    const o = { x: 0, z: 0 };
    expect(closestPoints(o, o, { x: 1, z: 1 }, { x: 1, z: 1 })).toEqual([o, { x: 1, z: 1 }]);
    expect(closestPoints(o, o, { x: -1, z: 1 }, { x: 1, z: 1 })[1]).toEqual({ x: 0, z: 1 });
    expect(closestPoints({ x: -1, z: 0 }, { x: 1, z: 0 }, { x: 0.5, z: 2 }, { x: 0.5, z: 2 })[0]).toEqual({ x: 0.5, z: 0 });
    const [a, b] = closestPoints({ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 1 }, { x: 3, z: 3 }); // past both ends
    expect(a).toEqual({ x: 2, z: 0 });
    expect(b).toEqual({ x: 3, z: 1 });
    const [c, d] = closestPoints({ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 1, z: -1 }, { x: 1, z: -3 }); // before the second's start
    expect(c).toEqual({ x: 1, z: 0 });
    expect(d).toEqual({ x: 1, z: -1 });
    expect(closestPoints({ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 0, z: 1 }, { x: 2, z: 1 })[0].z).toBe(0); // parallel
  });

  it("steers the troop out of Punch's way; he's never pushed, only slides along a body he walks into", () => {
    const { push, walls } = space([body(0, 0, 0, 0, 0, 0.3), body(0.5, 0)]);
    expect(push[0]).toEqual({ x: 0, z: 0 });
    expect(push[1]!.x).toBeGreaterThan(0);
    expect(walls[0]![0]!.x).toBe(1);
    expect(walls[1]![0]!.x).toBe(-1);
    expect(slide({ x: 2, z: 1 }, walls[0]!)).toEqual({ x: 0, z: 1 }); // into it: only the sideways part is left
    expect(slide({ x: -2, z: 1 }, walls[0]!)).toEqual({ x: -2, z: 1 }); // away from it: as he likes
  });

  it("parts two troop monkeys equally; one held still (groomed) stays put", () => {
    const [, a, b] = personalSpace([body(50, 50), body(0, 0), body(0.9, 0)]);
    expect(a!.x).toBeCloseTo(-b!.x);
    const [, held, other] = personalSpace([body(50, 50), body(0, 0), body(0.9, 0)], 1);
    expect(held).toEqual({ x: 0, z: 0 });
    expect(other!.x).toBeGreaterThan(b!.x);
    const [, deep] = personalSpace([body(50, 50), body(0, 0), body(0.3, 0)], 1); // landed on: it gives way after all
    expect(deep!.x).toBeLessThan(0);
  });

  it("leaves alone bodies that are clear, on another level, or end to end only when moving apart sideways", () => {
    const clear = BODY_LENGTH * 0.4 + 0.1;
    expect(personalSpace([body(50, 50), body(0, 0), body(clear, 0)])).toEqual([0, 1, 2].map(() => ({ x: 0, z: 0 })));
    expect(personalSpace([body(50, 50), body(0, 0, 0, 0, 0), body(0.3, 0, 0, 0, 1)])[1]).toEqual({ x: 0, z: 0 });
    // Walking side by side, a body's width apart: slim capsules, so no crowding.
    expect(personalSpace([body(50, 50), body(0, 0, 0, 2), body(0.6, 0, 0, 2)])[1]).toEqual({ x: 0, z: 0 });
    // Walking nose to tail, as close: their lengths overlap.
    expect(personalSpace([body(50, 50), body(0, 0, 0, 2), body(0, 0.6, 0, 2)])[1]!.z).toBeLessThan(0);
  });

  it("parts bodies exactly on top of each other a fixed way, no faster than the limit", () => {
    const pushes = personalSpace([body(0, 0, 0, 0, 0, 0.3), body(0, 0), body(0, 0)]);
    for (const p of pushes.slice(1)) expect(Math.hypot(p.x, p.z)).toBeLessThanOrEqual(3 + 1e-9);
    expect(pushes[1]).not.toEqual(pushes[2]);
    expect(personalSpace([body(0, 0, 0, 0, 0, 0.3), body(0, 0), body(0, 0)])).toEqual(pushes); // the same every time
  });
});
