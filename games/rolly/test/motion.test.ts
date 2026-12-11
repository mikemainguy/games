import { describe, expect, it } from "vitest";
import { LIFT_THRESHOLD, createLiftDetector } from "../src/view/lift";
import { JUMP_PULSE_MS, createMotionInput, requestMotionPermission } from "../src/view/motion";
import { DEAD_ZONE, TILT_CAP, calibrate, deviceToScreen, downFromOrientation, shapeTilt } from "../src/view/tilt";

const close = (v: { x: number; y: number; z?: number }, want: { x: number; y: number; z?: number }) => {
  expect(v.x).toBeCloseTo(want.x, 6);
  expect(v.y).toBeCloseTo(want.y, 6);
  if (want.z !== undefined) expect(v.z).toBeCloseTo(want.z, 6);
};

describe("downFromOrientation", () => {
  it("points into the screen when flat, to the bottom when upright, and to the right edge when tipped right", () => {
    close(downFromOrientation(0, 0), { x: 0, y: 0, z: -1 });
    close(downFromOrientation(90, 0), { x: 0, y: -1, z: 0 });
    close(downFromOrientation(0, 90), { x: 1, y: 0, z: 0 });
  });
});

describe("calibrate", () => {
  /** The screen tilt for an orientation, measured from a calibrated posture. */
  const tiltFrom = (from: [number, number], to: [number, number]) => {
    const level = calibrate(downFromOrientation(...from))(downFromOrientation(...to));
    return { x: level.x, y: level.y };
  };

  it("makes the calibration posture level, whatever it is", () => {
    for (const posture of [[0, 0], [45, 10], [90, 0], [70, -20]] as [number, number][]) close(tiltFrom(posture, posture), { x: 0, y: 0 });
  });

  it("feels tilt at first order even when held upright", () => {
    // Top edge tipped 20° away from an upright hold: the ball rolls to the screen's top.
    close(tiltFrom([90, 0], [70, 0]), { x: 0, y: Math.sin((20 * Math.PI) / 180) });
    // Right edge tipped down 10° from a 45° hold: the ball rolls right.
    const right = tiltFrom([45, 0], [45, 10]);
    expect(right.x).toBeGreaterThan(0.1);
    expect(Math.abs(right.y)).toBeLessThan(0.02);
  });

  it("handles a face-down calibration", () => {
    const flip = calibrate({ x: 0, y: 0, z: 1 });
    close(flip({ x: 0, y: 0, z: 1 }), { x: 0, y: 0, z: -1 });
  });
});

describe("deviceToScreen", () => {
  it("follows the screen's rotation", () => {
    expect(deviceToScreen(1, 0, 0)).toEqual({ x: 1, y: 0 });
    // Turned a quarter counter-clockwise: the device's right edge is the screen's top.
    expect(deviceToScreen(1, 0, 90)).toEqual({ x: 0, y: 1 });
    expect(deviceToScreen(0, 1, 90)).toEqual({ x: -1, y: 0 });
    expect(deviceToScreen(1, 0, 180)).toEqual({ x: -1, y: 0 });
    expect(deviceToScreen(1, 0, 270)).toEqual({ x: 0, y: -1 });
  });
});

describe("shapeTilt", () => {
  it("ignores shakes inside the dead zone, starts from zero past it, and caps steep tilts", () => {
    expect(shapeTilt({ x: DEAD_ZONE / 2, y: 0 })).toEqual({ x: 0, y: 0 });
    expect(shapeTilt({ x: DEAD_ZONE + 0.001, y: 0 }).x).toBeLessThan(0.002);
    const steep = shapeTilt({ x: 0, y: -0.9 });
    expect(steep.y).toBeCloseTo(-TILT_CAP);
    expect(steep.x).toBeCloseTo(0);
  });
});

describe("lift detector", () => {
  const upright = { x: 0, y: -1, z: 0 };
  it("fires on a sharp upward acceleration, once per lift", () => {
    const lift = createLiftDetector();
    expect(lift.update({ x: 0, y: LIFT_THRESHOLD - 1, z: 0 }, upright, 0)).toBe(false);
    expect(lift.update({ x: 0, y: LIFT_THRESHOLD + 1, z: 0 }, upright, 10)).toBe(true);
    expect(lift.update({ x: 0, y: LIFT_THRESHOLD + 1, z: 0 }, upright, 100)).toBe(false);
    expect(lift.update({ x: 0, y: LIFT_THRESHOLD + 1, z: 0 }, upright, 1000)).toBe(true);
  });

  it("ignores lowering the phone and sideways shakes", () => {
    const lift = createLiftDetector();
    expect(lift.update({ x: 0, y: -10, z: 0 }, upright, 0)).toBe(false);
    expect(lift.update({ x: 10, y: 0, z: 10 }, upright, 500)).toBe(false);
  });
});

describe("motion input", () => {
  const setup = () => {
    const target = new EventTarget();
    let time = 0;
    let angle = 0;
    const motion = createMotionInput({ target, screenAngle: () => angle, now: () => time });
    const orient = (beta: number | null, gamma: number | null) => target.dispatchEvent(Object.assign(new Event("deviceorientation"), { beta, gamma }));
    const move = (acceleration: unknown) => target.dispatchEvent(Object.assign(new Event("devicemotion"), { acceleration }));
    return { target, motion, orient, move, tick: (ms: number) => (time += ms), rotate: (a: number) => (angle = a) };
  };

  it("calibrates on the first reading, then smooths toward the tilt", () => {
    const { motion, orient } = setup();
    expect(motion.active).toBe(false);
    orient(60, 0);
    expect(motion.active).toBe(true);
    expect(motion.read().tilt).toEqual({ x: 0, y: 0 });
    orient(60, 20);
    const first = motion.read().tilt.x;
    for (let i = 0; i < 20; i++) orient(60, 20);
    expect(first).toBeGreaterThan(0);
    expect(motion.read().tilt.x).toBeGreaterThan(first);
  });

  it("recalibrates on request and when the screen rotates", () => {
    const { target, motion, orient, rotate } = setup();
    orient(60, 0);
    for (let i = 0; i < 20; i++) orient(60, 25);
    motion.recalibrate();
    expect(motion.read().tilt).toEqual({ x: 0, y: 0 });
    orient(60, 25);
    expect(motion.read().tilt).toEqual({ x: 0, y: 0 });
    for (let i = 0; i < 20; i++) orient(60, 0);
    rotate(90);
    target.dispatchEvent(new Event("orientationchange"));
    orient(60, 0);
    expect(motion.read().tilt).toEqual({ x: 0, y: 0 });
  });

  it("holds jump briefly after a lift or a tap", () => {
    const { motion, orient, move, tick } = setup();
    move({ x: 0, y: 10, z: 0 }); // before any orientation: no "up" known yet
    expect(motion.read().jump).toBe(false);
    orient(90, 0);
    move({ x: 0, y: null, z: 0 });
    move(null);
    expect(motion.read().jump).toBe(false);
    move({ x: 0, y: 10, z: 0 });
    expect(motion.read().jump).toBe(true);
    tick(JUMP_PULSE_MS + 1);
    expect(motion.read().jump).toBe(false);
    motion.tap();
    expect(motion.read().jump).toBe(true);
  });

  it("ignores readings without angles, and stops listening after dispose", () => {
    const { motion, orient } = setup();
    orient(null, null);
    expect(motion.active).toBe(false);
    motion.dispose();
    orient(10, 10);
    expect(motion.active).toBe(false);
  });
});

describe("requestMotionPermission", () => {
  it("asks each API that needs asking, and fails on any refusal or error", async () => {
    const granted = { requestPermission: async () => "granted" as const };
    expect(await requestMotionPermission([undefined, {}, granted, granted])).toBe(true);
    expect(await requestMotionPermission([granted, { requestPermission: async () => "denied" as const }])).toBe(false);
    expect(
      await requestMotionPermission([
        {
          requestPermission: async () => {
            throw new Error("not from a tap");
          },
        },
      ]),
    ).toBe(false);
  });
});
