import { pointerEvent as pointer } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createHoldButton, createThumbStick, stickDeadZone } from "../src";

describe("createThumbStick", () => {
  it("reads how far the finger has moved, full at the rim, and springs back when it lifts", () => {
    const base = new EventTarget();
    const stick = createThumbStick(base, 50);
    expect(stick.read()).toEqual({ x: 0, y: 0 });
    base.dispatchEvent(pointer("pointerdown", 100, 100));
    base.dispatchEvent(pointer("pointermove", 125, 100));
    expect(stick.read()).toEqual({ x: 0.5, y: 0 });
    base.dispatchEvent(pointer("pointermove", 100, 0)); // far up: clamped to the rim, and screen up is +y
    expect(stick.read()).toEqual({ x: 0, y: 1 });
    expect(stick.knob).toEqual({ x: 0, y: -50 });
    base.dispatchEvent(pointer("pointermove", 0, 0, 2)); // another finger doesn't push it
    base.dispatchEvent(pointer("pointerup", 100, 0, 2)); // nor lift this one
    expect(stick.read()).toEqual({ x: 0, y: 1 });
    base.dispatchEvent(pointer("lostpointercapture", 100, 0));
    expect(stick.read()).toEqual({ x: 0, y: 0 });
    expect(stick.knob).toEqual({ x: 0, y: 0 });
    base.dispatchEvent(pointer("pointermove", 150, 100)); // no finger down
    expect(stick.read().x).toBe(0);
  });

  it("captures the finger, so sliding off the circle keeps pushing", () => {
    const captured: number[] = [];
    const base = Object.assign(new EventTarget(), { setPointerCapture: (id: number) => captured.push(id) });
    createThumbStick(base);
    base.dispatchEvent(pointer("pointerdown", 0, 0, 3));
    expect(captured).toEqual([3]);
  });

  it("blocks the browser's own touch handling, and stops listening once disposed", () => {
    const base = new EventTarget();
    const stick = createThumbStick(base, 10);
    const down = pointer("pointerdown", 0, 0);
    let blocked = false;
    Object.assign(down, { preventDefault: () => (blocked = true) });
    base.dispatchEvent(down);
    expect(blocked).toBe(true);
    stick.dispose();
    base.dispatchEvent(pointer("pointermove", 10, 0));
    expect(stick.read().x).toBe(0);
  });
});

describe("createHoldButton", () => {
  it("is held while a finger is on it, and lets go when it lifts or slides off", () => {
    const target = new EventTarget();
    const button = createHoldButton(target);
    expect(button.held).toBe(false);
    target.dispatchEvent(pointer("pointerdown", 0, 0));
    expect(button.held).toBe(true);
    target.dispatchEvent(pointer("pointerleave", 0, 0));
    expect(button.held).toBe(false);
    target.dispatchEvent(pointer("pointerdown", 0, 0));
    target.dispatchEvent(pointer("pointercancel", 0, 0));
    expect(button.held).toBe(false);
    button.dispose();
    target.dispatchEvent(pointer("pointerdown", 0, 0));
    expect(button.held).toBe(false);
  });
});

describe("stickDeadZone", () => {
  it("zeroes small travel on each axis and rescales the rest, so the rim is still 1", () => {
    expect(stickDeadZone({ x: 0.1, y: 1 }, 0.2)).toEqual({ x: 0, y: 1 });
    const half = stickDeadZone({ x: -0.6, y: 0.2 }, 0.2);
    expect(half.x).toBeCloseTo(-0.5);
    expect(half.y).toBe(0);
    expect(stickDeadZone({ x: 1, y: -1 }, 0.2)).toEqual({ x: 1, y: -1 });
  });
});
