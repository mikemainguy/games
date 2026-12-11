import { type LiftDetector, createLiftDetector } from "./lift";
import { type ScreenTilt, type Vec3, calibrate, deviceToScreen, downFromOrientation, shapeTilt } from "./tilt";

/** A lift or tap holds jump down this long, so the sim (which jumps on the press) sees one press. */
export const JUMP_PULSE_MS = 120;
/** Each orientation reading moves the tilt this fraction of the way: smooths sensor jitter. */
const SMOOTHING = 0.35;

export interface MotionInput {
  /** Screen-relative tilt, shaped (dead zone, cap) and smoothed, and whether jump is held right now. */
  read(): { tilt: ScreenTilt; jump: boolean };
  /** Has any orientation reading arrived? False on desktops and before permission. */
  readonly active: boolean;
  /** Treat the next reading's posture as level (que-4ctqamv). */
  recalibrate(): void;
  /** The tap-to-jump backup (que-db2c6d0). */
  tap(): void;
  dispose(): void;
}

export interface MotionOptions {
  /** Gets deviceorientation, devicemotion and orientationchange: the window. */
  target: EventTarget;
  /** screen.orientation.angle, read on every reading so rotation is followed (que-nersc1d). */
  screenAngle: () => number;
  now: () => number;
  lift?: LiftDetector;
}

/** Phone sensors → tilt and jump. Rotating the screen recalibrates, so turning the phone doesn't fling the ball. */
export function createMotionInput({ target, screenAngle, now, lift = createLiftDetector() }: MotionOptions): MotionInput {
  let toLevel: ((down: Vec3) => Vec3) | undefined;
  let down: Vec3 | undefined;
  let tilt: ScreenTilt = { x: 0, y: 0 };
  let jumpUntil = -Infinity;
  let active = false;

  const onOrientation = (event: Event) => {
    const { beta, gamma } = event as DeviceOrientationEvent;
    if (beta === null || gamma === null || beta === undefined || gamma === undefined) return;
    active = true;
    down = downFromOrientation(beta, gamma);
    toLevel ??= calibrate(down);
    const level = toLevel(down);
    const raw = shapeTilt(deviceToScreen(level.x, level.y, screenAngle()));
    tilt = { x: tilt.x + (raw.x - tilt.x) * SMOOTHING, y: tilt.y + (raw.y - tilt.y) * SMOOTHING };
  };
  const onMotion = (event: Event) => {
    const a = (event as DeviceMotionEvent).acceleration;
    if (!down || !a || a.x === null || a.y === null || a.z === null) return;
    if (lift.update({ x: a.x, y: a.y, z: a.z }, down, now())) jumpUntil = now() + JUMP_PULSE_MS;
  };
  const recalibrate = () => {
    toLevel = undefined;
    tilt = { x: 0, y: 0 };
  };

  target.addEventListener("deviceorientation", onOrientation);
  target.addEventListener("devicemotion", onMotion);
  target.addEventListener("orientationchange", recalibrate);

  return {
    read: () => ({ tilt, jump: now() < jumpUntil }),
    get active() {
      return active;
    },
    recalibrate,
    tap() {
      jumpUntil = now() + JUMP_PULSE_MS;
    },
    dispose() {
      target.removeEventListener("deviceorientation", onOrientation);
      target.removeEventListener("devicemotion", onMotion);
      target.removeEventListener("orientationchange", recalibrate);
    },
  };
}

type PermissionApi = { requestPermission?: () => Promise<PermissionState | "granted" | "denied"> } | undefined;

/**
 * iOS only sends motion events after asking, from a tap. Other browsers don't ask.
 * Returns false if the player said no or asking failed.
 */
export async function requestMotionPermission(apis: PermissionApi[]): Promise<boolean> {
  for (const api of apis) {
    if (typeof api?.requestPermission !== "function") continue;
    try {
      if ((await api.requestPermission()) !== "granted") return false;
    } catch {
      return false;
    }
  }
  return true;
}
