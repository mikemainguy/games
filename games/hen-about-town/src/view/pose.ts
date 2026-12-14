/** Small easing and angle helpers for the view: pure, so they test without Babylon. */

export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** How far to ease towards a target this frame, for something that settles in about `ms`. */
export const follow = (frameMs: number, ms: number) => 1 - Math.exp(-frameMs / Math.max(1, ms));

/** An angle wrapped into [-π, π). */
export function wrapAngle(a: number): number {
  const t = (a + Math.PI) % (Math.PI * 2);
  return (t < 0 ? t + Math.PI * 2 : t) - Math.PI;
}

/** Eases an angle towards another the short way round. */
export const easeAngle = (from: number, to: number, k: number) => from + wrapAngle(to - from) * k;
