import { describe, expect, it } from "vitest";
import { createFixedStepper } from "../src";

const run = (stepper: ReturnType<typeof createFixedStepper>, elapsed: number) => {
  const ticks: number[] = [];
  const result = stepper.advance(elapsed, (tick) => ticks.push(tick));
  return { ticks, ...result };
};

describe("createFixedStepper", () => {
  it("runs one tick per whole step and carries the remainder as alpha", () => {
    const stepper = createFixedStepper({ stepMs: 10 });
    expect(run(stepper, 25)).toEqual({ ticks: [0, 1], steps: 2, alpha: 0.5, droppedMs: 0 });
    expect(run(stepper, 5)).toEqual({ ticks: [2], steps: 1, alpha: 0, droppedMs: 0 });
    expect(stepper.tick).toBe(3);
  });

  it("runs no tick when less than a step has accumulated", () => {
    const stepper = createFixedStepper({ stepMs: 10 });
    expect(run(stepper, 4)).toEqual({ ticks: [], steps: 0, alpha: 0.4, droppedMs: 0 });
  });

  it("runs the same ticks no matter how frame time is split, below the cap", () => {
    const options = { stepMs: 10, maxStepsPerAdvance: 100 };
    const steady = createFixedStepper(options);
    const jittery = createFixedStepper(options);
    for (let i = 0; i < 100; i++) steady.advance(10, () => {});
    for (const ms of [5, 40, 3, 300, 12, 640]) jittery.advance(ms, () => {});
    expect(steady.tick).toBe(100);
    expect(jittery.tick).toBe(100);
  });

  it("caps ticks per advance and drops the excess instead of spiralling", () => {
    const stepper = createFixedStepper({ stepMs: 10, maxStepsPerAdvance: 3 });
    const result = run(stepper, 1005);
    expect(result.ticks).toEqual([0, 1, 2]);
    expect(result.droppedMs).toBe(970);
    expect(result.alpha).toBeCloseTo(0.5);
  });

  it("defaults to at most 5 ticks per advance", () => {
    const stepper = createFixedStepper({ stepMs: 10 });
    expect(run(stepper, 1000).steps).toBe(5);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])("rejects stepMs %s", (stepMs) => {
    expect(() => createFixedStepper({ stepMs })).toThrow(RangeError);
  });

  it.each([0, 1.5])("rejects maxStepsPerAdvance %s", (maxStepsPerAdvance) => {
    expect(() => createFixedStepper({ stepMs: 10, maxStepsPerAdvance })).toThrow(RangeError);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])("rejects elapsedMs %s", (elapsed) => {
    expect(() => createFixedStepper({ stepMs: 10 }).advance(elapsed, () => {})).toThrow(RangeError);
  });
});
