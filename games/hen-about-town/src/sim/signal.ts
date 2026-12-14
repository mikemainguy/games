/** Mill Road's crosswalk signal (SPEC.md, Traffic): a fixed cycle, so a patient hen can time her crossing. */

export type Light = "green" | "yellow" | "red";

export const GREEN_TICKS = 14 * 60;
export const YELLOW_TICKS = 3 * 60;
export const RED_TICKS = 9 * 60;
export const CYCLE_TICKS = GREEN_TICKS + YELLOW_TICKS + RED_TICKS;
/** The walk sign goes off this long before the cars' green, so nobody's caught halfway. */
export const CLEAR_TICKS = 2 * 60;

export interface Signal {
  /** The cars' light. */
  light: Light;
  /** The crosswalk's walk sign. */
  walk: boolean;
  /** Ticks until the light changes. */
  remaining: number;
}

/** The signal at a tick (any integer, negative too: traffic warms up before the day starts). */
export function signalAt(tick: number): Signal {
  const t = ((tick % CYCLE_TICKS) + CYCLE_TICKS) % CYCLE_TICKS;
  if (t < GREEN_TICKS) return { light: "green", walk: false, remaining: GREEN_TICKS - t };
  if (t < GREEN_TICKS + YELLOW_TICKS) return { light: "yellow", walk: false, remaining: GREEN_TICKS + YELLOW_TICKS - t };
  const remaining = CYCLE_TICKS - t;
  return { light: "red", walk: remaining > CLEAR_TICKS, remaining };
}
