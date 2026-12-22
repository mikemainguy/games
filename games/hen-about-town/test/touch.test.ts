import { pointerEvent as pointer } from "@g/testing";
import { describe, expect, it } from "vitest";
import { CONTROLS_HINT, PAD_HINT, TOUCH_HINT, controlsHint } from "../src/view/hud";
import { mergeKeys } from "../src/view/padControls";
import { createSteering } from "../src/view/steering";
import { TOUCH, createTouchKeys } from "../src/view/touch";

const elements = () => ({ stick: new EventTarget(), flap: new EventTarget() });

describe("Hen About Town on a phone", () => {
  it("walks her forward with the stick pushed up, and turns her with it pushed sideways", () => {
    const el = elements();
    const touch = createTouchKeys(el, { radius: 50, deadZone: 0.2 });
    expect(touch.read()).toEqual({ x: 0, z: 0, flap: false });
    el.stick.dispatchEvent(pointer("pointerdown", 100, 100));
    el.stick.dispatchEvent(pointer("pointermove", 100, 0)); // all the way up
    expect(touch.read()).toEqual({ x: 0, z: 1, flap: false });
    expect(touch.knob).toEqual({ x: 0, y: -50 });
    el.stick.dispatchEvent(pointer("pointermove", 150, 100)); // all the way right: turns on the spot
    expect(touch.read()).toEqual({ x: 1, z: 0, flap: false });
    el.stick.dispatchEvent(pointer("pointerup", 150, 100));
    expect(touch.read()).toEqual({ x: 0, z: 0, flap: false });
  });

  it("walks straight when the thumb drifts a little sideways", () => {
    const el = elements();
    const touch = createTouchKeys(el, { radius: 50, deadZone: 0.2 });
    el.stick.dispatchEvent(pointer("pointerdown", 100, 100));
    el.stick.dispatchEvent(pointer("pointermove", 105, 50)); // mostly up, a little right
    const keys = touch.read();
    expect(keys.x).toBe(0);
    expect(keys.z).toBeGreaterThan(0.9);
    // Through the steering, her heading doesn't creep round.
    const steering = createSteering(0);
    for (let i = 0; i < 60; i++) steering.step(keys, 1000 / 60);
    expect(steering.heading).toBe(0);
  });

  it("flaps while Flap is held, and adds to the keys and pad", () => {
    const el = elements();
    const touch = createTouchKeys(el);
    el.flap.dispatchEvent(pointer("pointerdown", 0, 0));
    expect(touch.read().flap).toBe(true);
    expect(mergeKeys({ x: 1, z: 0, flap: false }, touch.read())).toEqual({ x: 1, z: 0, flap: true });
    el.flap.dispatchEvent(pointer("pointerup", 0, 0));
    expect(touch.read().flap).toBe(false);
    touch.dispose();
    el.flap.dispatchEvent(pointer("pointerdown", 0, 0));
    expect(touch.read().flap).toBe(false);
  });

  it("uses the settings' stick by default", () => {
    expect(TOUCH.radius).toBeGreaterThan(20);
    expect(TOUCH.deadZone).toBeGreaterThan(0);
    expect(TOUCH.deadZone).toBeLessThan(0.5);
  });

  it("names the controls being used in the hint", () => {
    expect(controlsHint(false, false)).toBe(CONTROLS_HINT);
    expect(controlsHint(false, true)).toBe(TOUCH_HINT);
    expect(controlsHint(true, true)).toBe(PAD_HINT);
  });
});
