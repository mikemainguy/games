import type { Vec3 } from "../sim/layout";
import { SETTINGS } from "../settings";

/**
 * A hint (dec-00fdk8y): the camera glides over to someone she needs to find, holds there, and glides back. How long
 * each part takes, and how far back and high it looks from while it's there.
 */
export const GLANCE = SETTINGS.camera.glance;

/** How far over the camera is (0 on her, 1 on them), `ms` into a glance; undefined once it's back. Eased both ways. */
export function glanceWeight(ms: number, g = GLANCE): number | undefined {
  const ease = (t: number) => t * t * (3 - 2 * t);
  if (ms < 0 || ms >= g.outMs + g.holdMs + g.backMs) return undefined;
  if (ms < g.outMs) return ease(ms / g.outMs);
  if (ms < g.outMs + g.holdMs) return 1;
  return ease(1 - (ms - g.outMs - g.holdMs) / g.backMs);
}

/**
 * Who a hint should show, as something's picked up (or she starts with it): where it goes, if that's a neighbour
 * she hasn't been shown today. Marks them shown.
 */
export function newNeed(to: string | { x: number; z: number }, shown: Set<string>): string | undefined {
  if (typeof to !== "string" || to === "coop" || shown.has(to)) return undefined;
  shown.add(to);
  return to;
}

export interface Glance {
  /** Glide over to `at` (followed as it moves: a wanderer's place) and back. */
  start(at: Readonly<Vec3>): void;
  /** Gliding, holding or gliding back. */
  readonly active: boolean;
  /** Per frame: how far over (0–1), and to where. */
  step(ms: number): { weight: number; at: Readonly<Vec3> | undefined };
}

export function createGlance(): Glance {
  let at: Readonly<Vec3> | undefined;
  let t = 0;
  return {
    start(to) {
      [at, t] = [to, 0];
    },
    get active() {
      return at !== undefined;
    },
    step(ms) {
      if (!at) return { weight: 0, at };
      t += ms;
      const weight = glanceWeight(t);
      if (weight === undefined) at = undefined;
      return { weight: weight ?? 0, at };
    },
  };
}
