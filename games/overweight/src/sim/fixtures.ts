import type { Elf } from "./elf";
import type { LoadKind } from "./loads";
import { type Box3, type Room, inBox } from "./room";
import type { Vec3 } from "./vec";

/** Things that go into the pocket as soon as they're picked up, rather than taking the elf's hands. */
export const POCKETED: readonly LoadKind[] = ["key", "match"];

export type Fixed = { pocketed: LoadKind } | { unlocked: true } | { lit: true };

const middle = (b: Box3): Vec3 => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 });
const near = (a: Vec3, b: Vec3, reach: number) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) <= reach;

/**
 * After the elf acts: pockets a key or match it just picked up; unlocks the lock if it's reached with the key; lights
 * the fire if it's reached with a match and enough sticks in the hearth. Returns what happened, for the world's events.
 */
export function tend(room: Room, elf: Elf, pocket: Set<LoadKind>): Fixed[] {
  const done: Fixed[] = [];
  const held = elf.holding;
  if (held && POCKETED.includes(held.kind)) {
    elf.release();
    held.remove();
    pocket.add(held.kind);
    done.push({ pocketed: held.kind });
  }
  const at = elf.mesh.position;
  const { lock, fireplace: fire } = room;
  if (lock?.locked && pocket.has("key") && near(at, lock.at, lock.reach)) {
    lock.unlock();
    done.push({ unlocked: true });
  }
  if (fire && !fire.lit && pocket.has("match") && near(at, middle(fire.hearth), fire.reach) && sticksIn(room) >= fire.sticks) {
    for (const stick of hearthSticks(room)) stick.remove(); // they burn: no more use as weights
    fire.light();
    done.push({ lit: true });
  }
  return done;
}

const hearthSticks = (room: Room) => (room.fireplace ? room.loads.filter((l) => l.kind === "stick" && !l.gone && inBox(room.fireplace!.hearth, l.node.position)) : []);
/** How many sticks lie in the room's hearth. */
export const sticksIn = (room: Room) => hearthSticks(room).length;
