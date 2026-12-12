import { pointerEvent as pointer } from "@g/testing";
import { describe, expect, it } from "vitest";
import { combineInputs, createTouchInput } from "../src/view/touch";

const elements = () => ({ stick: new EventTarget(), jump: new EventTarget(), groom: new EventTarget() });

describe("touch input", () => {
  it("walks by dragging the stick, full speed at its rim, and stops when the finger lifts", () => {
    const el = elements();
    const touch = createTouchInput(el, 50);
    expect(touch.read()).toEqual({ x: 0, z: 0, jump: false, groom: false });
    el.stick.dispatchEvent(pointer("pointerdown", 100, 100));
    el.stick.dispatchEvent(pointer("pointermove", 125, 100));
    expect(touch.read()).toMatchObject({ x: 0.5, z: 0 });
    el.stick.dispatchEvent(pointer("pointermove", 100, 0)); // far up: clamped to the rim
    expect(touch.read()).toMatchObject({ x: 0, z: 1 });
    expect(touch.knob).toEqual({ x: 0, y: -50 });
    el.stick.dispatchEvent(pointer("pointermove", 0, 0, 2)); // another finger doesn't steer
    expect(touch.read()).toMatchObject({ x: 0, z: 1 });
    el.stick.dispatchEvent(pointer("pointerup", 100, 0, 2)); // nor lift this one
    expect(touch.read().z).toBe(1);
    el.stick.dispatchEvent(pointer("pointerup", 100, 0));
    expect(touch.read()).toEqual({ x: 0, z: 0, jump: false, groom: false });
    expect(touch.knob).toEqual({ x: 0, y: 0 });
    el.stick.dispatchEvent(pointer("pointermove", 150, 100)); // no finger down
    expect(touch.read().x).toBe(0);
  });

  it("captures the thumb on the stick, so sliding off the circle keeps walking", () => {
    const el = elements();
    const captured: number[] = [];
    Object.assign(el.stick, { setPointerCapture: (id: number) => captured.push(id) });
    createTouchInput(el);
    el.stick.dispatchEvent(pointer("pointerdown", 0, 0, 3));
    expect(captured).toEqual([3]);
  });

  it("holds Jump and Groom while pressed, and lets go when the finger slides off", () => {
    const el = elements();
    const touch = createTouchInput(el);
    el.jump.dispatchEvent(pointer("pointerdown", 0, 0));
    el.groom.dispatchEvent(pointer("pointerdown", 0, 0, 2));
    expect(touch.read()).toMatchObject({ jump: true, groom: true });
    el.jump.dispatchEvent(pointer("pointerup", 0, 0));
    el.groom.dispatchEvent(pointer("pointerleave", 0, 0, 2));
    expect(touch.read()).toMatchObject({ jump: false, groom: false });
    touch.dispose();
    el.jump.dispatchEvent(pointer("pointerdown", 0, 0));
    expect(touch.read().jump).toBe(false);
  });

  it("combines with the keyboard", () => {
    expect(combineInputs({ x: 1, z: 0, jump: false, groom: true }, { x: 0, z: 1, jump: true, groom: false })).toEqual({ x: 1, z: 1, jump: true, groom: true });
  });
});
