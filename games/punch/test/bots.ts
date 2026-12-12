import { type Input, IDLE } from "../src/sim/input";
import { groundAt } from "../src/sim/layout";
import { PUNCH_RADIUS } from "../src/sim/punch";
import { horizontalSpeed } from "../src/sim/rules";
import { TROOP_RADIUS } from "../src/sim/troop";
import type { World } from "../src/sim/world";

/** A scripted player for the whole run. Make a fresh one per run: players keep state. */
export type Player = (tick: number, world: World) => Input;

/** Slower than STARTLE_SPEED: what a careful player does with Shift held. */
export const TIPTOE = 0.45;

/**
 * Plays like a careful player: walks to the nearest shy monkey, jumps up each
 * ledge on the way, tiptoes for the last few metres, then sits and grooms it.
 */
export function befriendAll({ tiptoeWithin = 4.5 } = {}): Player {
  let jumpHeld = false;
  return (_tick, world) => {
    const p = world.punch.mesh.position;
    const feet = p.y - PUNCH_RADIUS;
    const shy = world.troop.filter((m) => !m.friend);
    if (shy.length === 0) return IDLE;
    const distanceTo = (m: World["troop"][number]) => Math.hypot(m.mesh.position.x - p.x, m.mesh.position.z - p.z);
    const target = shy.reduce((a, b) => (distanceTo(b) < distanceTo(a) ? b : a));
    const t = target.mesh.position;
    const d = distanceTo(target);
    const dy = t.y - TROOP_RADIUS - feet;
    if (d <= 1 && Math.abs(dy) < 0.5) {
      jumpHeld = false;
      return { x: 0, z: 0, jump: false, groom: target.grounded || horizontalSpeed(world.punch.velocity) > 0.1 };
    }
    const dir = { x: (t.x - p.x) / d, z: (t.z - p.z) / d };
    const speed = d > tiptoeWithin ? 1 : TIPTOE;
    const ahead = groundAt(world.layout, p.x + dir.x * 0.9, p.z + dir.z * 0.9);
    const jump = world.punch.grounded && ahead > feet + 0.3 && !jumpHeld;
    jumpHeld = jump;
    return { x: dir.x * speed, z: dir.z * speed, jump, groom: false };
  };
}

/** Runs laps at full speed and never grooms anyone. */
export const runLaps = (): Player => (tick) => ({ x: Math.cos(tick / 50), z: Math.sin(tick / 50), jump: false, groom: false });

export const idle = (): Player => () => IDLE;

/** Runs straight at the nearest monkey on the ground-level perches, at full speed. */
export function rushIn(): Player {
  const inner = befriendAll({ tiptoeWithin: 0 });
  return (tick, world) => ({ ...inner(tick, world), groom: false });
}
