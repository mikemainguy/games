/** Pure animation maths for the view: plain numbers, no Babylon, so it tests in isolation. */

/** An angle in (-π, π]. */
export function wrapAngle(a: number): number {
  const t = (a + Math.PI) % (Math.PI * 2);
  return (t <= 0 ? t + Math.PI * 2 : t) - Math.PI;
}

/** Turns `current` towards `target` the short way round, by at most `maxStep` radians. */
export function turnToward(current: number, target: number, maxStep: number): number {
  const diff = wrapAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

/** The yaw that faces a model (built facing +z) along (x, z). */
export const yawOf = (x: number, z: number) => Math.atan2(x, z);

/** A walking bounce: up and down twice per stride cycle, never below the ground. */
export const walkBob = (phase: number, amplitude: number) => Math.abs(Math.sin(phase)) * amplitude;

export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Smooth 0 → 1 as t goes from `from` to `to`. */
export function smoothstep(from: number, to: number, t: number): number {
  const x = clamp01((t - from) / (to - from));
  return x * x * (3 - 2 * x);
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type Rgb = readonly [number, number, number];
export const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** How far a follower closes on its target in `ms`: frame-rate independent smoothing with a time constant `tauMs`. */
export const follow = (ms: number, tauMs: number) => 1 - Math.exp(-ms / tauMs);

/** How fast a model is turning (rad/s, + right: its yaw growing), from its yaw before and after `ms`; smoothed with `last`. */
export const turnRate = (last: number, before: number, after: number, ms: number) =>
  ms > 0 ? lerp(last, (wrapAngle(after - before) * 1000) / ms, follow(ms, 90)) : last;
