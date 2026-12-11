export interface FixedStepperOptions {
  /** Length of one sim tick in milliseconds, e.g. 1000 / 60. */
  stepMs: number;
  /** Most ticks one advance() may run before dropping time, so a stalled tab cannot freeze the game. Default 5. */
  maxStepsPerAdvance?: number;
}

export interface AdvanceResult {
  /** Ticks run during this advance. */
  steps: number;
  /** Fraction of a tick left over, in [0, 1). The view interpolates by this between the last two sim states. */
  alpha: number;
  /** Real time discarded because maxStepsPerAdvance was hit. */
  droppedMs: number;
}

export interface FixedStepper {
  readonly stepMs: number;
  /** Ticks run so far. The next tick passed to `step` has this number. */
  readonly tick: number;
  /**
   * Feeds real elapsed time in and runs whole sim ticks for it.
   * The caller (the view layer) measures time; the sim only ever sees tick numbers.
   */
  advance(elapsedMs: number, step: (tick: number) => void): AdvanceResult;
}

/** Fixed-timestep accumulator: sim ticks run at a constant rate regardless of frame rate. */
export function createFixedStepper({ stepMs, maxStepsPerAdvance = 5 }: FixedStepperOptions): FixedStepper {
  if (!(stepMs > 0) || !Number.isFinite(stepMs)) throw new RangeError(`stepMs must be a positive number, got ${stepMs}`);
  if (!Number.isInteger(maxStepsPerAdvance) || maxStepsPerAdvance < 1) {
    throw new RangeError(`maxStepsPerAdvance must be a positive integer, got ${maxStepsPerAdvance}`);
  }

  let accumulator = 0;
  let tick = 0;

  return {
    stepMs,
    get tick() {
      return tick;
    },
    advance(elapsedMs, step) {
      if (!(elapsedMs >= 0) || !Number.isFinite(elapsedMs)) {
        throw new RangeError(`elapsedMs must be a non-negative number, got ${elapsedMs}`);
      }
      accumulator += elapsedMs;
      let steps = 0;
      while (accumulator >= stepMs && steps < maxStepsPerAdvance) {
        step(tick);
        tick += 1;
        steps += 1;
        accumulator -= stepMs;
      }
      let droppedMs = 0;
      if (accumulator >= stepMs) {
        const kept = accumulator % stepMs;
        droppedMs = accumulator - kept;
        accumulator = kept;
      }
      return { steps, alpha: accumulator / stepMs, droppedMs };
    },
  };
}
