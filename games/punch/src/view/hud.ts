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

/** keys: walk the way the arrows point on screen; turn: Left and Right turn, Up and Down walk (`?controls=turn`). */
export type Controls = "keys" | "turn" | "touch";

const WORDS = {
  keys: { ready: "Arrows or WASD to walk · Space to jump", lantern: "Press Space to let your lantern go", groom: "Hold E to groom" },
  turn: { ready: "Left and Right to turn · Up and Down to walk · Space to jump", lantern: "Press Space to let your lantern go", groom: "Hold E to groom" },
  touch: { ready: "Drag the circle to walk · Jump to climb", lantern: "Tap Jump to let your lantern go", groom: "Hold Groom" },
} as const;

/**
 * The quiet hint at the top: only what to press, only when it matters. No counters, clocks or
 * scores (dec-2wc4h9x): the narration tells the story, and this only helps the hands.
 */
export function hintText(world: World, controls: Controls = "keys"): string {
  const words = WORDS[controls];
  if (world.phase === "ready") return words.ready;
  if (world.canRelease) return words.lantern;
  if (world.phase !== "playing") return "";
  if (world.grooming !== undefined) return "Grooming…";
  if (world.anchor.waiting) return "Oran-Mama is still back there: walk Punch back to her";
  const near = nearestShy(world);
  return near && near.distance <= GROOM_RADIUS ? words.groom : "";
}
