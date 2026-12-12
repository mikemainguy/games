import { GROOM_RADIUS, TICKS_PER_SECOND, horizontalDistance } from "../sim/rules";
import type { Phase, World } from "../sim/world";

/** Ticks as "m:ss", rounding up, so a countdown shows 0:00 only when time is up. */
export function formatClock(ticks: number): string {
  const seconds = Math.max(0, Math.ceil(ticks / TICKS_PER_SECOND));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export interface StatsState {
  phase: Phase;
  friends: number;
  troopSize: number;
  played: number;
  dayTicks: number;
  best: number | undefined;
}

/** The bottom line: friends made, the time to sunset, and the best day. */
export function statsText({ phase, friends, troopSize, played, dayTicks, best }: StatsState): string {
  const bestText = best === undefined ? "" : ` · best day ${formatClock(best)}`;
  const day =
    phase === "ready" ? "a whole day ahead" : phase === "won" ? `day took ${formatClock(played)}` : phase === "lost" ? "the sun has set" : `sunset in ${formatClock(dayTicks - played)}`;
  return `Friends ${friends}/${troopSize} · ${day}${bestText}`;
}

/** The shy monkey nearest Punch on about his level, if one is close enough to talk about. */
export function nearestShy(world: World, within = 2.4): { index: number; distance: number } | undefined {
  const at = world.punch.mesh.position;
  let best: { index: number; distance: number } | undefined;
  world.troop.forEach((m, index) => {
    const p = m.mesh.position;
    const distance = horizontalDistance(at, p);
    if (m.friend || Math.abs(p.y - at.y) > 0.8 || distance > within || (best && best.distance <= distance)) return;
    best = { index, distance };
  });
  return best;
}

export const READY_TEXT = "Win the trust of all six monkeys before sunset. Tiptoe up (Shift), then hold E to groom.";

/** The top line: a passing message first, then what to do next. */
export function statusText(world: World, message: string | undefined): string {
  if (world.phase === "ready") return READY_TEXT;
  if (world.phase !== "playing") return "";
  if (message) return message;
  if (world.grooming !== undefined) return `Grooming… ${Math.floor(world.troop[world.grooming]!.trust * 100)}%`;
  const near = nearestShy(world);
  if (!near) return "";
  return near.distance <= GROOM_RADIUS ? "Hold E to groom" : "Tiptoe closer (Shift), then hold E";
}
