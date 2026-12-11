/** Input for each tick: what the player is doing at that tick. */
export type InputScript<I> = (tick: number) => I;

/**
 * Builds an input script: `idle` on every tick except those listed.
 * `scriptInputs({ jump: false }, { 30: { jump: true } })` jumps on tick 30 only.
 */
export function scriptInputs<I>(idle: I, at: Readonly<Record<number, I>> = {}): InputScript<I> {
  return (tick) => (Object.hasOwn(at, tick) ? (at[tick] as I) : idle);
}

/**
 * Runs `count` sim ticks, numbered from `startTick`, giving each its scripted input.
 * Returns the next tick number, so runs can be chained.
 */
export function runTicks(count: number, step: (tick: number) => void, input?: undefined, startTick?: number): number;
export function runTicks<I>(
  count: number,
  step: (tick: number, input: I) => void,
  input: InputScript<I>,
  startTick?: number,
): number;
export function runTicks<I>(
  count: number,
  step: (tick: number, input: I) => void,
  input: InputScript<I> = () => undefined as I,
  startTick = 0,
): number {
  if (!Number.isInteger(count) || count < 0) throw new RangeError(`count must be a non-negative integer, got ${count}`);
  for (let i = 0; i < count; i++) step(startTick + i, input(startTick + i));
  return startTick + count;
}
