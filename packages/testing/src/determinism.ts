import { expect } from "vitest";

export interface DeterminismOptions {
  seed: number;
  /** If given, a run with this seed must differ, which proves the seed is actually used. */
  otherSeed?: number;
}

/**
 * Checks the sim is deterministic (pri-t6n2ecr): `run(seed)` twice must give
 * deep-equal results. Make `run` build everything from scratch and return
 * something observable, such as poseOf(bodies) or the score. Also assert
 * inside `run` that something happened: two frozen runs are trivially equal.
 * Returns the first run's result.
 */
export async function assertDeterministic<T>(
  run: (seed: number) => T | Promise<T>,
  { seed, otherSeed }: DeterminismOptions,
): Promise<T> {
  const first = await run(seed);
  const second = await run(seed);
  expect(second, `run(${seed}) gave different results on a second run: the sim is not deterministic`).toEqual(first);
  if (otherSeed !== undefined) {
    const other = await run(otherSeed);
    expect(other, `run(${otherSeed}) matched run(${seed}): the seed is not reaching the sim`).not.toEqual(first);
  }
  return first;
}
