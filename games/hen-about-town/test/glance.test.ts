import { describe, expect, it } from "vitest";
import { PLACES } from "../src/sim/layout";
import { WANDER } from "../src/sim/wanderers";
import { GLANCE, createGlance, glanceWeight, newNeed } from "../src/view/glance";
import { shown } from "../src/view/markers";

const total = GLANCE.outMs + GLANCE.holdMs + GLANCE.backMs;

describe("the hint glance", () => {
  it("glides over, holds, glides back, and ends", () => {
    expect(glanceWeight(0)).toBe(0);
    expect(glanceWeight(GLANCE.outMs / 2)).toBeCloseTo(0.5);
    expect(glanceWeight(GLANCE.outMs + 1)).toBe(1);
    expect(glanceWeight(total - 1)).toBeLessThan(0.01);
    expect(glanceWeight(total)).toBeUndefined();
    expect(glanceWeight(-1)).toBeUndefined();
  });

  it("follows where they are as they move, and is done once back", () => {
    const g = createGlance();
    expect(g.step(16)).toEqual({ weight: 0, at: undefined });
    const at = { x: 1, y: 0, z: 2 };
    g.start(at);
    expect(g.active).toBe(true);
    g.step(GLANCE.outMs + 10);
    at.x = 5; // a wanderer walks on
    expect(g.step(10)).toEqual({ weight: 1, at: { x: 5, y: 0, z: 2 } });
    g.step(total);
    expect(g.active).toBe(false);
  });

  it("shows each neighbour once a day, never the coop or a spot", () => {
    const seen = new Set<string>();
    expect(newNeed("billy", seen)).toBe("billy");
    expect(newNeed("billy", seen)).toBeUndefined();
    expect(newNeed("coop", seen)).toBeUndefined();
    expect(newNeed({ x: 1, z: 2 }, seen)).toBeUndefined();
  });
});

describe("a wanderer's beacon", () => {
  it("shows only near where the camera looks; everyone else's always", () => {
    const billy = PLACES.billy!;
    const near = { x: billy.x + WANDER.beaconWithin - 1, y: 0, z: billy.z };
    const far = { x: billy.x + WANDER.beaconWithin + 1, y: 0, z: billy.z };
    expect(shown(billy, near)).toBe(true);
    expect(shown(billy, far)).toBe(false);
    expect(shown(billy, undefined)).toBe(true);
    expect(shown(PLACES.barnaby!, { x: 500, y: 0, z: 500 })).toBe(true);
  });
});
