import type { Rng } from "@g/core";
import { type ItemKind, type ItemSpec, LEVEL, type Spot } from "../levels";
import { SETTINGS } from "../settings";
import { PLACES, type Vec3, distance2, groundAt } from "./layout";

/**
 * The day's things to carry (SPEC.md, Errands; src/levels/). Every item is out from the start, unless it waits
 * `after` another's delivery; Mabel carries one at a time, in any order. A neighbour hands over what they have when
 * she walks up; one lying about she picks up by walking onto it. Pure rules.
 */
export const ITEMS: readonly ItemSpec[] = LEVEL.items;
export type Item = ItemKind;

/** Near enough to hand it over (or be handed it), and to pick one up off the ground. */
export const DELIVER_RADIUS = SETTINGS.errands.deliverRadius;
export const PICKUP_RADIUS = SETTINGS.errands.pickupRadius;

/**
 * Where an item is. Waiting: where it started, with `holder` (a character's id, or "coop") or lying `at` a spot.
 * Carried: in her beak. Lying: where it fell when she was bumped. Done: delivered; `at` the spot, if it went to one.
 */
export interface ItemState {
  state: "waiting" | "carried" | "lying" | "done";
  holder?: string;
  at?: Vec3;
  /** An item with a body (itemBodies.ts): how it's turned, as a quaternion (x, y, z, w), lying or carried. */
  turn?: readonly [number, number, number, number];
}

export interface Errands {
  readonly items: ItemState[];
  /** The one she carries, by index. */
  held: number | undefined;
  carrying: boolean;
}

const standing = (s: Spot): Vec3 => ({ x: s.x, y: groundAt(s.x, s.z), z: s.z });

/** Each item where it starts: one from a list (a spot or someone) is picked by `rng` (the day's seed). */
export function startErrands(rng: Rng, items: readonly ItemSpec[] = ITEMS): Errands {
  const states = items.map(({ from }): ItemState => {
    const start = Array.isArray(from) ? rng.pick(from) : from;
    if (start === "mabel") return { state: "carried" };
    if (typeof start === "string") return { state: "waiting", holder: start };
    return { state: "waiting", at: standing(start) };
  });
  const held = states.findIndex((s) => s.state === "carried");
  return { items: states, held: held < 0 ? undefined : held, carrying: held >= 0 };
}

export const errandsDone = (e: Readonly<Errands>) => e.items.every((s) => s.state === "done");

/** Waiting for her, and not held back for another's delivery. */
export function available(e: Readonly<Errands>, i: number, items: readonly ItemSpec[] = ITEMS): boolean {
  const s = e.items[i]!;
  if (s.state === "lying") return true;
  const after = items[i]!.after;
  return s.state === "waiting" && (after === undefined || e.items[items.findIndex((it) => it.id === after)]?.state === "done");
}

/** Where an item waiting for her is: its holder's place, or the ground it lies on. */
export const whereIs = (s: ItemState): Vec3 => (s.holder !== undefined ? PLACES[s.holder]! : s.at!);

/** Where it goes. */
export const goalOf = (spec: ItemSpec): Vec3 => (typeof spec.to === "string" ? PLACES[spec.to]! : standing(spec.to));

export type ErrandEvent = { type: "delivered"; index: number } | { type: "pickedUp"; index: number; item: Item };

/** One tick: hand over what she carries when she reaches where it goes; empty-handed, take what's within reach. */
export function errandStep(e: Errands, feet: Vec3, items: readonly ItemSpec[] = ITEMS): ErrandEvent | undefined {
  if (e.held !== undefined) {
    const index = e.held;
    if (distance2(feet, goalOf(items[index]!)) > DELIVER_RADIUS) return undefined;
    const to = items[index]!.to;
    e.items[index] = typeof to === "string" ? { state: "done" } : { state: "done", at: goalOf(items[index]!) };
    [e.held, e.carrying] = [undefined, false];
    return { type: "delivered", index };
  }
  for (let i = 0; i < e.items.length; i++) {
    if (!available(e, i, items)) continue;
    const s = e.items[i]!;
    const at = whereIs(s);
    const reach = s.holder !== undefined ? distance2(feet, at) < DELIVER_RADIUS : distance2(feet, at) < PICKUP_RADIUS && Math.abs(feet.y - at.y) < 0.8;
    if (!reach) continue;
    e.items[i] = { state: "carried" };
    [e.held, e.carrying] = [i, true];
    return { type: "pickedUp", index: i, item: items[i]!.kind };
  }
  return undefined;
}

/** A bump or a flap (dec-faej8t5): what she carries falls here. */
export function drop(e: Errands, at: Vec3): void {
  if (e.held === undefined) return;
  e.items[e.held] = { state: "lying", at: { ...at } };
  [e.held, e.carrying] = [undefined, false];
}
