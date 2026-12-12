import { GROOM_RADIUS, horizontalDistance } from "../sim/rules";
import type { World } from "../sim/world";

/** The shy monkey nearest Punch on about his level, if one is close enough to sit beside. */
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

/**
 * The quiet hint at the top: only what to press, only when it matters. No counters, clocks or
 * scores (dec-2wc4h9x): the narration tells the story, and this only helps the hands.
 */
export function hintText(world: World): string {
  if (world.phase === "ready") return "Arrows or WASD to walk · Space to jump";
  if (world.canRelease) return "Press Space to let your lantern go";
  if (world.phase !== "playing") return "";
  if (world.grooming !== undefined) return "Grooming…";
  const near = nearestShy(world);
  return near && near.distance <= GROOM_RADIUS ? "Hold E to groom" : "";
}
