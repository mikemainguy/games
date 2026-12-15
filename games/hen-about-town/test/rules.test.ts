import { SETTINGS } from "../src/settings";
import { readSwitches } from "../src/switches";
import { describe, expect, it } from "vitest";
import { KNOCK_UP, bumpedBy, knockback, touches } from "../src/sim/bump";
import { ERRANDS, PICKUP_RADIUS, drop, errandStep, errandsDone, startErrands } from "../src/sim/errands";
import { FLAPS, GLIDE_FALL, REFILL_TICKS, flapStep, glide, rested } from "../src/sim/flight";
import { IDLE, clampInput } from "../src/sim/input";
import { BOXES, MILL_ROAD, PLACES, groundAt, nearestSidewalk } from "../src/sim/layout";
import { isGrounded, steer, yawOf } from "../src/sim/rules";
import { CLEAR_TICKS, CYCLE_TICKS, GREEN_TICKS, YELLOW_TICKS, signalAt } from "../src/sim/signal";
import { type Vehicle, xOf } from "../src/sim/traffic";

const car = (over: Partial<Vehicle> = {}): Vehicle => ({ id: 0, lane: 0, kind: "car", t: 0, v: 11, attentive: true, honked: false, paint: 0, ...over });

describe("input", () => {
  it("limits the walk to unit length and zeroes junk", () => {
    expect(clampInput({ x: 1, z: 1, flap: true }).x).toBeCloseTo(Math.SQRT1_2);
    expect(clampInput({ x: Number.NaN, z: 0.5, flap: 1 as unknown as boolean })).toEqual({ x: 0, z: 0.5, flap: false });
    expect(clampInput(IDLE)).toEqual(IDLE);
  });
});

describe("flight", () => {
  it("flaps on a press while she has flaps, and they come back on the ground", () => {
    const s = rested();
    for (let i = 0; i < FLAPS; i++) expect(flapStep(s, true, false)).toBe(true);
    expect(flapStep(s, true, false)).toBe(false); // out of puff
    for (let i = 0; i < REFILL_TICKS * 2; i++) flapStep(s, false, false);
    expect(s.flaps).toBe(0); // nothing back in the air
    for (let i = 0; i < REFILL_TICKS; i++) flapStep(s, false, true);
    expect(s.flaps).toBe(1);
    for (let i = 0; i < REFILL_TICKS * 5; i++) flapStep(s, false, true);
    expect(s.flaps).toBe(FLAPS);
  });

  it("glides: holding flap caps the fall", () => {
    expect(glide(-5, true)).toBe(-GLIDE_FALL);
    expect(glide(-5, false)).toBe(-5);
    expect(glide(2, true)).toBe(2);
  });
});

describe("signal", () => {
  it("cycles green, yellow, red, and shows walk only on red, clearing before the green", () => {
    expect(signalAt(0)).toMatchObject({ light: "green", walk: false });
    expect(signalAt(GREEN_TICKS).light).toBe("yellow");
    expect(signalAt(GREEN_TICKS + YELLOW_TICKS)).toMatchObject({ light: "red", walk: true });
    expect(signalAt(CYCLE_TICKS - CLEAR_TICKS)).toMatchObject({ light: "red", walk: false });
    expect(signalAt(-1)).toEqual(signalAt(CYCLE_TICKS - 1));
  });
});

describe("the town", () => {
  it("knows what stands where: the ground, a curb, a fence top, and never a wall beside her", () => {
    expect(groundAt(-30, -20)).toBe(0);
    expect(groundAt(0, MILL_ROAD.z0 - 1)).toBeCloseTo(0.1);
    expect(groundAt(10, -7)).toBeCloseTo(0.8);
    expect(groundAt(10, -7, 0, 0.2)).toBe(0); // reaching the fence's foot, it's not her floor
  });

  it("finds the nearest sidewalk, inside the neighbourhood", () => {
    expect(nearestSidewalk({ x: 5, z: 0.5 })).toMatchObject({ x: 5, z: MILL_ROAD.z1 + 0.3 });
    expect(nearestSidewalk({ x: 500, z: -2 }).x).toBeLessThan(60);
    expect(BOXES.some((b) => b.kind === "bound")).toBe(true);
  });
});

describe("bumps", () => {
  const onLane = (x: number, y = 0) => ({ x, y, z: -1.75 });
  it("touch a vehicle's box, but not over its roof or beside it", () => {
    expect(touches(car(), onLane(2), 0.25)).toBe(true);
    expect(touches(car(), onLane(2, 1.5), 0.25)).toBe(false);
    expect(touches(car(), onLane(3), 0.25)).toBe(false);
    expect(touches(car({ kind: "truck" }), onLane(3, 1.5), 0.25)).toBe(true);
  });

  it("only from a moving vehicle, knocking her along its way and out of its lane", () => {
    expect(bumpedBy([car({ v: 0 })], onLane(0), 0.25)).toBeUndefined();
    expect(bumpedBy([car()], onLane(0), 0.25)?.id).toBe(0);
    expect(knockback(car(), { x: 0, y: 0, z: -2 })).toEqual({ x: 5, y: KNOCK_UP, z: -3 });
    expect(knockback(car({ lane: 1 }), { x: 0, y: 0, z: 2 })).toMatchObject({ x: -5, z: 3 });
    expect(xOf(car({ lane: 1, t: 10 }))).toBe(-10);
  });
});

describe("errands", () => {
  it("hands each item over at its neighbour, the last at home", () => {
    const e = startErrands();
    expect(errandStep(e, { x: 0, y: 0, z: 0 })).toBeUndefined();
    for (const [i, { to }] of ERRANDS.entries()) expect(errandStep(e, PLACES[to]!)).toEqual({ type: "delivered", index: i });
    expect(errandsDone(e)).toBe(true);
    expect(e.carrying).toBe(false);
    expect(errandStep(e, PLACES.coop)).toBeUndefined();
  });

  it("drops it on a bump, where she can pick it up again", () => {
    const e = startErrands();
    const at = { x: 3, y: 0, z: -1 };
    drop(e, at);
    drop(e, { x: 9, y: 0, z: 9 }); // nothing more to drop
    expect(e).toMatchObject({ carrying: false, dropped: at });
    expect(errandStep(e, PLACES.barnaby!)).toBeUndefined(); // empty-handed, nothing to hand over
    expect(errandStep(e, { ...at, x: at.x + PICKUP_RADIUS * 0.9 })).toEqual({ type: "pickedUp", item: "letter" });
    expect(e.carrying).toBe(true);
  });
});

describe("small rules", () => {
  it("steers, stands and faces", () => {
    expect(steer({ x: 0, z: 0 }, { x: 3, z: 4 }, 1)).toEqual({ x: 0.6, z: 0.8 });
    expect(steer({ x: 0, z: 0 }, { x: 0.1, z: 0 }, 1)).toEqual({ x: 0.1, z: 0 });
    expect(isGrounded(0.02, 0, 0)).toBe(true);
    expect(isGrounded(0.5, 0, 0)).toBe(false);
    expect(yawOf({ x: 1, z: 0 })).toBeCloseTo(Math.PI / 2);
  });
});

describe("the start-up switches", () => {
  it("come from the settings file, the URL winning for one run", () => {
    const base = { movement: "scripted" as const, debug: false };
    expect(readSwitches("", base)).toEqual(base);
    expect(readSwitches("?physics&debug", base)).toEqual({ movement: "physics", debug: true });
    expect(readSwitches("?scripted", { movement: "physics", debug: true })).toEqual({ movement: "scripted", debug: true });
    expect(readSwitches("?seed=3").movement).toBe(SETTINGS.switches.movement);
  });
});
