/** Seeded pseudo-random number generator. The only source of randomness sim code may use. */
export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Integer in [min, max). */
  int(min: number, max: number): number;
  /** Float in [min, max). */
  range(min: number, max: number): number;
  /** One element of a non-empty array. */
  pick<T>(items: readonly T[]): T;
  /** Internal state. `createRng(rng.getState())` continues the exact same sequence. */
  getState(): number;
}

/**
 * Creates a mulberry32 generator. The same seed always gives the same sequence,
 * on every platform, which is what replays and server-side sims rely on.
 *
 * @param seed any number; it is truncated to an unsigned 32-bit integer
 */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    int(min, max) {
      if (!Number.isInteger(min) || !Number.isInteger(max) || max <= min) {
        throw new RangeError(`int(min, max) needs integers with min < max, got ${min}, ${max}`);
      }
      return min + Math.floor(next() * (max - min));
    },
    range(min, max) {
      if (!(max > min)) throw new RangeError(`range(min, max) needs min < max, got ${min}, ${max}`);
      return min + next() * (max - min);
    },
    pick(items) {
      if (items.length === 0) throw new RangeError("pick() needs a non-empty array");
      return items[Math.floor(next() * items.length)] as (typeof items)[number];
    },
    getState: () => state,
  };
}
