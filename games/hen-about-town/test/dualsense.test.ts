import { describe, expect, it, vi } from "vitest";
import { DEAD_ZONE, type PadLike, choosePad, createDualSense, deadZone, isDualSense, readPad } from "../src/input/dualsense";
import { DUALSENSE_ID, fakePad } from "./fakePad";

describe("a DualSense", () => {
  it("knows a DualSense, and prefers one to any other standard pad", () => {
    expect(isDualSense(DUALSENSE_ID)).toBe(true);
    expect(isDualSense("DualSense Wireless Controller")).toBe(true);
    expect(isDualSense("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)")).toBe(false);
    const xbox = fakePad({ id: "Xbox Wireless Controller" });
    const ds = fakePad();
    expect(choosePad([null, xbox, ds])).toBe(ds);
    expect(choosePad([xbox])).toBe(xbox); // any standard pad will do
    expect(choosePad([fakePad({ mapping: "" })])).toBeUndefined(); // an unknown layout: its indexes mean nothing
    expect(choosePad([{ ...ds, connected: false }])).toBeUndefined();
  });

  it("names every button, with presses and releases between reads", () => {
    const first = readPad(fakePad({ held: ["cross", "l1", "touchpad", "up"] }));
    expect(first.connected && first.dualSense).toBe(true);
    expect([...first.held].sort()).toEqual(["cross", "l1", "touchpad", "up"]);
    expect([...first.pressed].sort()).toEqual(["cross", "l1", "touchpad", "up"]);
    const next = readPad(fakePad({ held: ["cross", "ps"] }), first.held);
    expect([...next.pressed]).toEqual(["ps"]);
    expect([...next.released].sort()).toEqual(["l1", "touchpad", "up"]);
    expect(next.value.ps).toBe(1);
    expect(next.value.mute).toBe(0); // past the standard mapping: absent here
    const gone = readPad(undefined, next.held);
    expect(gone.connected).toBe(false);
    expect([...gone.released].sort()).toEqual(["cross", "ps"]); // unplugged: what was held is let go
    expect(readPad(undefined).released.size).toBe(0);
  });

  it("reads the triggers, the sticks through a round dead zone, and touches where reported", () => {
    const s = readPad(fakePad({ values: { l2: 0.25, r2: 2 }, axes: [0.05, -0.05, 1, 0], touches: [{ touchId: 3, position: [0.5, -0.25] }] }));
    expect(s.l2).toBe(0.25);
    expect(s.r2).toBe(1); // clamped
    expect(s.left).toEqual({ x: 0, y: 0 }); // resting drift
    expect(s.right.x).toBeCloseTo(1);
    expect(s.touches).toEqual([{ id: 3, x: 0.5, y: -0.25 }]);
    expect(deadZone(DEAD_ZONE * 2, 0).x).toBeGreaterThan(0);
    expect(deadZone(DEAD_ZONE * 2, 0).x).toBeLessThan(DEAD_ZONE * 2); // rescaled from the edge of the zone
    expect(deadZone(Number.NaN, 0.9).x).toBe(0);
    expect(Math.hypot(deadZone(1, 1).x, deadZone(1, 1).y)).toBeCloseTo(1); // a diagonal no faster
  });

  it("polls the browser's pads, and rumbles the one it reads", () => {
    const playEffect = vi.fn(() => Promise.resolve("complete"));
    let pads: (PadLike | null)[] = [];
    const ds = createDualSense(() => pads);
    expect(ds.poll().connected).toBe(false); // none till a button's been pressed on the page
    ds.rumble(1, 1, 100); // nothing to rumble: no harm
    pads = [fakePad({ held: ["options"], actuator: { playEffect } })];
    expect([...ds.poll().pressed]).toEqual(["options"]);
    expect(ds.poll().pressed.size).toBe(0); // still held: no new press
    expect(ds.state.held.has("options")).toBe(true);
    ds.rumble(2, 0.5, 200);
    expect(playEffect).toHaveBeenCalledWith("dual-rumble", { duration: 200, strongMagnitude: 1, weakMagnitude: 0.5 });
    expect(createDualSense().poll().connected).toBe(false); // the real navigator, here with no pads
  });
});
