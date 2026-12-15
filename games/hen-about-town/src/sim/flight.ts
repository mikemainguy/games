/** Mabel's flaps (SPEC.md, Flight): a little stamina, a short rise each, and a glide down. Pure rules. */
import { SETTINGS } from "../settings";

/** Flaps she has when rested. Upgrades raise it in later slices. */
export const FLAPS = SETTINGS.flight.flaps;
/** Each flap sets her rising speed (m/s): about 0.55 m of height under gravity. */
export const FLAP_RISE = SETTINGS.flight.flapRise;
/** Holding flap while falling caps the fall (m/s). */
export const GLIDE_FALL = SETTINGS.flight.glideFall;
/** On the ground, one flap comes back every this many ticks (0.5 s). */
export const REFILL_TICKS = SETTINGS.flight.refillTicks;

export interface Stamina {
  flaps: number;
  /** Ticks towards the next flap back. */
  refill: number;
}

export const rested = (): Stamina => ({ flaps: FLAPS, refill: 0 });

/** One tick: did she flap (a fresh press with a flap left)? On the ground, flaps come back. */
export function flapStep(stamina: Stamina, pressed: boolean, grounded: boolean): boolean {
  const flapped = pressed && stamina.flaps > 0;
  if (flapped) {
    stamina.flaps--;
    stamina.refill = 0;
  } else if (grounded && stamina.flaps < FLAPS && ++stamina.refill >= REFILL_TICKS) {
    stamina.flaps++;
    stamina.refill = 0;
  }
  return flapped;
}

/** Her vertical speed after this tick's glide: holding flap, she falls no faster than GLIDE_FALL. */
export const glide = (vy: number, holding: boolean) => (holding && vy < -GLIDE_FALL ? -GLIDE_FALL : vy);
