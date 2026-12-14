/**
 * Cross-fades between clips with at most two weighted at a time, their weights summing to exactly 1.
 * Babylon blends a bone's rotation correctly only then: with three or more clips weighted (even at
 * 1e-100, as an exponential fade leaves them), or two short of 1, it takes another path that
 * collapses the pose, so Mabel's Flap showed only when nothing else was still fading out.
 */
export interface CrossFade<T> {
  /** The clip fading in (or in). */
  current: T;
  /** The clip fading out, if one is. */
  previous: T | undefined;
  /** How far `current` has faded in: its weight; `previous` has the rest. */
  amount: number;
}

export const startFade = <T>(clip: T): CrossFade<T> => ({ current: clip, previous: undefined, amount: 1 });

/** One frame towards `want`: `k` of the way (0–1). A fade done within 1% snaps, so the clip going out stops at exactly 0. */
export function fadeTowards<T>(fade: CrossFade<T>, want: T, k: number): void {
  if (want !== fade.current) {
    if (want === fade.previous) {
      fade.previous = fade.current; // turning back: the same two clips, the other way
      fade.amount = 1 - fade.amount;
    } else {
      // A third clip: whichever of the two showed more fades out from full; the other drops.
      fade.previous = fade.previous === undefined || fade.amount >= 0.5 ? fade.current : fade.previous;
      fade.amount = 0;
    }
    fade.current = want;
  }
  fade.amount += (1 - fade.amount) * k;
  if (fade.amount > 0.99) {
    fade.amount = 1;
    fade.previous = undefined;
  }
}

/** Each clip's weight now: the two in the fade share 1; every other clip is 0. */
export function weightOf<T>(fade: CrossFade<T>, clip: T): number {
  if (clip === fade.current) return fade.amount;
  return clip === fade.previous ? 1 - fade.amount : 0;
}
