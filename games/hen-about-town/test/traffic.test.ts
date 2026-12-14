import { createRng } from "@g/core";
import { describe, expect, it } from "vitest";
import { type Chick, alongTrail, chickStep, chicksHome, createChicks, recordTrail, scatter } from "../src/sim/chicks";
import { MILL_ROAD, PLACES } from "../src/sim/layout";
import { KINDS, LANES, type Lane, type Vehicle, createTraffic, obstacleAhead, stopsForLight } from "../src/sim/traffic";

const lane: Lane = { ...LANES[0]!, gap: [3, 3.5], trucks: 0, tractors: 0 };
const run = (ticks: number, light: "green" | "red", things: { x: number; y: number; z: number }[] = [], seed = 1) => {
  const traffic = createTraffic(createRng(seed), [lane]);
  const honks: Vehicle[] = [];
  for (let t = 0; t < ticks; t++) honks.push(...traffic.step(t, light, things));
  return { vehicles: traffic.vehicles, honks };
};

describe("traffic", () => {
  it("drives at the limit, spaced out, and leaves the road at its end", () => {
    const { vehicles } = run(60 * 40, "green");
    expect(vehicles.length).toBeGreaterThan(5);
    expect(vehicles.every((v) => Math.abs(v.v - lane.limit) < 0.01)).toBe(true);
    expect(vehicles.every((v) => v.t < 133)).toBe(true);
  });

  it("queues at a red light behind the stop line, keeping its distance", () => {
    const { vehicles } = run(60 * 40, "red");
    const stopped = vehicles.filter((v) => v.v < 0.05).sort((a, b) => b.t - a.t);
    expect(stopped.length).toBeGreaterThan(3);
    expect(stopped[0]!.t + 2.15).toBeLessThanOrEqual(lane.stopAt! + 0.01);
    for (let i = 1; i < stopped.length; i++) expect(stopped[i - 1]!.t - stopped[i]!.t).toBeGreaterThan(KINDS.car.length + 1.5);
  });

  it("runs a red it can't stop for, and stops for a yellow only when it can stop gently", () => {
    expect(stopsForLight("red", 11, 2)).toBe(false);
    expect(stopsForLight("red", 11, 20)).toBe(true);
    expect(stopsForLight("yellow", 11, 10)).toBe(false);
    expect(stopsForLight("yellow", 5, 10)).toBe(true);
    expect(stopsForLight("green", 0, 1)).toBe(false);
  });

  it("brakes and honks for a hen in the lane, if the driver notices; never for one on the sidewalk or above the roof", () => {
    const hen = { x: 0, y: 0, z: lane.z };
    const { vehicles, honks } = run(60 * 30, "green", [hen]);
    const first = vehicles.reduce((a, v) => (v.t > a.t ? v : a));
    if (first.attentive) expect(first.v).toBeLessThan(0.05);
    expect(honks.length).toBeGreaterThan(0);
    const car = { ...first, t: -10 };
    expect(obstacleAhead(car, [hen], [lane])).toBeCloseTo(10 - KINDS.car.length / 2); // from its front bumper
    expect(obstacleAhead(car, [{ ...hen, z: MILL_ROAD.z0 - 1 }], [lane])).toBeUndefined();
    expect(obstacleAhead(car, [{ ...hen, y: 2 }], [lane])).toBeUndefined();
    expect(obstacleAhead(car, [{ ...hen, x: 40 }], [lane])).toBeUndefined();
  });
});

describe("chicks", () => {
  const feet = { x: 0, y: 0, z: 0 };
  it("join her when she comes near, then follow her trail in a line", () => {
    const chicks = createChicks([{ x: 1, y: 0, z: 0 }, { x: 1.2, y: 0, z: 0.2 }, { x: 30, y: 0, z: 0 }]);
    const trail: typeof feet[] = [];
    expect(chickStep(chicks, feet, trail, 1 / 60)).toEqual([{ type: "joined", chick: 0 }, { type: "joined", chick: 1 }]);
    for (let z = 0; z <= 5; z += 0.05) {
      recordTrail(trail, { x: 0, y: 0, z }, 40);
      chickStep(chicks, { x: 0, y: 0, z }, trail, 1 / 60);
    }
    for (let i = 0; i < 60; i++) chickStep(chicks, { x: 0, y: 0, z: 5 }, trail, 1 / 60);
    expect(chicks[0]!.z).toBeCloseTo(5 - 0.55, 1);
    expect(chicks[1]!.z).toBeCloseTo(5 - 1.1, 1);
    expect(chicks[2]!.state).toBe("lost");
  });

  it("walks back along the trail, or to its end", () => {
    const trail = [{ x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }];
    expect(alongTrail(trail, { x: 0, y: 0, z: 2 }, 1.5)).toEqual({ x: 0, y: 0.5, z: 0.5 });
    expect(alongTrail(trail, { x: 0, y: 0, z: 2 }, 9)).toEqual({ x: 0, y: 1, z: 0 });
  });

  it("scatter to the sidewalk on a bump, wait there, and go home at the coop", () => {
    const chicks: Chick[] = createChicks([{ x: 0, y: 0, z: -1 }]);
    chickStep(chicks, { x: 0, y: 0, z: -1.5 }, [], 1 / 60);
    scatter(chicks);
    expect(chicks[0]).toMatchObject({ state: "scattered", to: { z: MILL_ROAD.z0 - 0.3 } });
    for (let i = 0; i < 120; i++) chickStep(chicks, { x: 30, y: 0, z: 20 }, [], 1 / 60);
    expect(chicks[0]).toMatchObject({ state: "scattered", z: MILL_ROAD.z0 - 0.3 });
    chickStep(chicks, chicks[0]!, [], 1 / 60);
    expect(chicks[0]!.state).toBe("following");
    expect(chickStep(chicks, PLACES.coop, [], 1 / 60)).toEqual([{ type: "home", chick: 0 }]);
    expect(chicksHome(chicks)).toBe(true);
  });
});
