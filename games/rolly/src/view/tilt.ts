/**
 * Phone tilt maths (iss-agpghyn), pure so it tests without a phone.
 * Device axes follow the DeviceOrientation spec: x to the screen's right, y to its top, z out of the screen.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Screen-relative tilt: x leans the ball to screen-right, y to screen-up. Each is the sine of the angle. */
export interface ScreenTilt {
  x: number;
  y: number;
}

const DEG = Math.PI / 180;

/** Which way is down, in device axes, from deviceorientation's beta and gamma (degrees). Alpha doesn't matter. */
export function downFromOrientation(beta: number, gamma: number): Vec3 {
  const b = beta * DEG;
  const g = gamma * DEG;
  return { x: Math.cos(b) * Math.sin(g), y: -Math.sin(b), z: -Math.cos(b) * Math.cos(g) };
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

/**
 * The rotation that takes `reference` (down at calibration) to straight into the screen,
 * so the posture the player calibrated in counts as lying flat (que-4ctqamv).
 * Tilting from there then moves "down" sideways at first order, in any posture.
 */
export function calibrate(reference: Vec3): (down: Vec3) => Vec3 {
  const target: Vec3 = { x: 0, y: 0, z: -1 };
  const axis = cross(reference, target);
  const sin = Math.hypot(axis.x, axis.y, axis.z);
  const cos = dot(reference, target);
  if (sin < 1e-9) {
    // Already flat, or exactly face down: no rotation, or a half turn about the y axis.
    return cos > 0 ? (d) => d : (d) => ({ x: -d.x, y: d.y, z: -d.z });
  }
  const k = { x: axis.x / sin, y: axis.y / sin, z: axis.z / sin };
  // Rodrigues' rotation of v about unit axis k: v cos + (k × v) sin + k (k·v)(1 − cos).
  return (v) => {
    const kv = cross(k, v);
    const kd = dot(k, v) * (1 - cos);
    return { x: v.x * cos + kv.x * sin + k.x * kd, y: v.y * cos + kv.y * sin + k.y * kd, z: v.z * cos + kv.z * sin + k.z * kd };
  };
}

/**
 * Device-axis tilt to screen axes. `angle` is screen.orientation.angle: 90 means the phone is
 * turned a quarter counter-clockwise, so the device's right edge is now the screen's top.
 */
export function deviceToScreen(x: number, y: number, angle: number): ScreenTilt {
  const a = angle * DEG;
  const round = (v: number) => Math.round(v * 1e9) / 1e9 + 0; // + 0 turns -0 into 0
  return { x: round(x * Math.cos(a) - y * Math.sin(a)), y: round(x * Math.sin(a) + y * Math.cos(a)) };
}

/** Below this the ball stays still: hands shake (sin 2°). */
export const DEAD_ZONE = 0.035;
/** Tilts past this count as this (sin 30°), matching the sim's MAX_TILT. */
export const TILT_CAP = 0.5;

/** Removes the dead zone (rescaling the rest so there's no jump at its edge) and caps the tilt. */
export function shapeTilt({ x, y }: ScreenTilt): ScreenTilt {
  const size = Math.hypot(x, y);
  if (size <= DEAD_ZONE) return { x: 0, y: 0 };
  const shaped = (Math.min(size, TILT_CAP) - DEAD_ZONE) * (TILT_CAP / (TILT_CAP - DEAD_ZONE));
  return { x: (x / size) * shaped, y: (y / size) * shaped };
}
