import { LIFT_LIMIT, REACH, REACH_UP, nearestLiftable } from "../sim/carry";
import { clockText } from "../sim/rules";
import type { Phase, World } from "../sim/world";

/** The status line for each phase. */
export function statusText(phase: Phase): string {
  switch (phase) {
    case "playing":
      return "";
    case "wrapped":
      return "Too slow! The wrapping machine got you.";
    case "splashed":
      return "Splosh! Into the cocoa.";
    case "cleared":
      return "Out! On to the next room…";
    case "won":
      return "The sleigh's away!";
  }
}

const NAMES: Record<string, string> = { sack: "mail sack", present: "present", crate: "crate", heater: "cocoa pot", ice: "ice block", snowball: "snowball", key: "hatch key" };

/** A load's name for the HUD, with its weight: "9 kg present" (or just "hatch key": a key weighs next to nothing). */
export const describe = (kind: string, mass: number) => (kind === "key" ? NAMES.key! : `${Math.round(mass)} kg ${NAMES[kind] ?? kind}`);

/** What E would do now: "E: put down …", "E: pick up …", "… is too heavy (over 20 kg)", or nothing. */
export function carryText(world: World): string {
  const { elf, room } = world;
  if (elf.holding) return `Carrying the ${describe(elf.holding.kind, elf.holding.mass)}. E: put it down (walk + E to throw)`;
  const at = elf.mesh.position;
  const free = room.loads.filter((l) => !l.gone);
  const i = nearestLiftable(
    at,
    free.map((l) => ({ x: l.node.position.x, y: l.node.position.y, z: l.node.position.z, mass: l.mass })),
  );
  if (i >= 0) return `E: pick up the ${describe(free[i]!.kind, free[i]!.mass)}`;
  const heavy = free.find((l) => l.mass > LIFT_LIMIT && Math.hypot(l.node.position.x - at.x, l.node.position.z - at.z) <= REACH && Math.abs(l.node.position.y - at.y) <= REACH_UP);
  if (heavy) return `The ${describe(heavy.kind, heavy.mass)} is too heavy to lift (over ${LIFT_LIMIT} kg)`;
  if (world.hasKey && room.lock?.locked) return "You've got the hatch key: take it to the hatch.";
  return "";
}

/** The clock's face: m:ss left in this room. */
export const clockFace = (world: World) => clockText(world.secondsLeft);

/** The results card. */
export function wonLines(seconds: number, wraps: number, best: number | undefined, isBest: boolean): string[] {
  const lines = [`Time: ${clockText(seconds)}`, wraps === 0 ? "Never wrapped!" : `Wrapped ${wraps} time${wraps === 1 ? "" : "s"}`];
  if (isBest) lines.push("A new best!");
  else if (best !== undefined) lines.push(`Best: ${clockText(best)}`);
  return lines;
}
