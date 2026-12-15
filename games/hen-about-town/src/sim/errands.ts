import { PLACES, type Place, type Vec3, distance2 } from "./layout";
import { SETTINGS } from "../settings";

/** The day's deliveries (SPEC.md, Errands): she starts with the letter; each neighbour gives the next. */
export const ERRANDS = [
  { item: "letter", to: "barnaby" },
  { item: "seed", to: "gertrude" },
  { item: "pie", to: "coop" },
] as const satisfies readonly { item: string; to: Place }[];
export type Item = (typeof ERRANDS)[number]["item"];

/** Near enough to hand it over, and to pick a dropped one up. */
export const DELIVER_RADIUS = SETTINGS.errands.deliverRadius;
export const PICKUP_RADIUS = SETTINGS.errands.pickupRadius;

export interface Errands {
  /** The errand under way: ERRANDS.length once they're all done. */
  index: number;
  carrying: boolean;
  /** Where it fell, after a bump. */
  dropped: Vec3 | undefined;
}

export const startErrands = (): Errands => ({ index: 0, carrying: true, dropped: undefined });
export const current = (e: Errands) => ERRANDS[e.index];
export const errandsDone = (e: Errands) => e.index >= ERRANDS.length;

export type ErrandEvent = { type: "delivered"; index: number } | { type: "pickedUp"; item: Item };

/** One tick: pick up what she dropped, or hand over what she carries when she reaches who it's for. */
export function errandStep(e: Errands, feet: Vec3): ErrandEvent | undefined {
  const errand = current(e);
  if (!errand) return undefined;
  if (!e.carrying) {
    if (e.dropped && distance2(feet, e.dropped) < PICKUP_RADIUS && Math.abs(feet.y - e.dropped.y) < 0.8) {
      e.carrying = true;
      e.dropped = undefined;
      return { type: "pickedUp", item: errand.item };
    }
    return undefined;
  }
  if (distance2(feet, PLACES[errand.to]) > DELIVER_RADIUS) return undefined;
  const index = e.index++;
  e.carrying = !errandsDone(e);
  return { type: "delivered", index };
}

/** A bump: what she carries falls here. */
export function drop(e: Errands, at: Vec3): void {
  if (!e.carrying) return;
  e.carrying = false;
  e.dropped = { ...at };
}
