/** Slowest and fastest coin spin, in radians per millisecond (about 0.25 to 0.8 turns a second). */
export const MIN_SPIN = 0.0016;
export const MAX_SPIN = 0.005;

/**
 * Each coin's spin, signed for direction: different speeds and both directions, so the coins
 * don't turn in lockstep. Fixed per coin (a golden-ratio sequence, not Math.random), so a level
 * always looks the same.
 */
export function coinSpin(index: number): number {
  const u = ((index + 1) * 0.6180339887) % 1; // spread evenly over [0, 1)
  const speed = MIN_SPIN + (MAX_SPIN - MIN_SPIN) * u;
  return index % 2 === 0 ? speed : -speed;
}
