import type { Vector3 } from "@babylonjs/core";
import { type Input, IDLE } from "../src/sim/input";
import { type Cell, type Level, cellAt, cellCenter, moves } from "../src/sim/level";
import type { World } from "../src/sim/world";

/** A scripted player for a whole run. Make a fresh one per run: players keep state. */
export type Player = (tick: number, world: World) => Input;

/** The shortest path of moves from `from` to the nearest of `targets` (both ends included), or undefined. */
export function pathToNearest(level: Level, from: Cell, targets: readonly Cell[]): Cell[] | undefined {
  const parent = new Map<Cell, Cell | undefined>([[from, undefined]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!;
    if (targets.includes(cell)) {
      const path = [cell];
      for (let p = parent.get(cell); p; p = parent.get(p)) path.unshift(p);
      return path;
    }
    for (const next of moves(level, cell)) {
      if (parent.has(next)) continue;
      parent.set(next, cell);
      queue.push(next);
    }
  }
  return undefined;
}

/**
 * Plans a path over the grid to the nearest coin and steers along it, cell centre
 * to cell centre: it jumps when the next cell is a tier up, and takes a run-up and
 * jumps at the edge to leap a hole. Speed is damped against the measured velocity.
 */
export function collector(level: Level): Player {
  let last: Vector3 | undefined;
  let stuck = 0;
  const axis = (to: number, at: number, velocity: number, top: number) => {
    const wanted = Math.max(-top, Math.min(top, (to - at) * 2));
    return Math.max(-1, Math.min(1, (wanted - velocity) * 0.6));
  };
  return (_tick, world) => {
    const p = world.ball.position;
    const v = last ? p.subtract(last).scale(60) : p.scale(0);
    last = p.clone();
    const here = cellAt(level, p.x, p.z);
    const targets = world.coins.filter((c) => !c.collected).map((c) => cellAt(level, c.mesh.position.x, c.mesh.position.z)!);
    if (!here) return { x: 0, z: 0, jump: false };
    const path = pathToNearest(level, here, targets);
    if (!path) return IDLE;
    const next = path[1] ?? path[0]!;
    const goal = cellCenter(level, next);
    const start = cellCenter(level, here);
    const leaping = Math.abs(next.col - here.col) + Math.abs(next.row - here.row) === 2;
    const climbing = next.height > here.height;
    // How far past this cell's centre the ball is, toward the next cell: 1 is this cell's edge.
    const progress = ((p.x - start.x) * Math.sign(goal.x - start.x) + (p.z - start.z) * Math.sign(goal.z - start.z)) / 1;
    const toNext = Math.hypot(goal.x - p.x, goal.z - p.z);
    stuck = climbing && Math.hypot(v.x, v.z) < 0.5 ? stuck + 1 : 0;
    const top = leaping ? 5 : climbing ? 3.5 : 2.5;
    return {
      x: axis(goal.x, p.x, v.x, top),
      z: axis(goal.z, p.z, v.z, top),
      jump: leaping ? progress > 0.55 : climbing && (toNext < 2.4 || stuck > 10) && !(stuck > 10 && stuck % 20 > 10),
    };
  };
}

/** The same player, but steering by tilting the phone instead of pushing: as on a phone with no keys. */
export function tiltCollector(level: Level): Player {
  const player = collector(level);
  return (tick, world) => {
    const { x, z, jump } = player(tick, world);
    return { x: 0, z: 0, jump, tilt: { x: x * 0.5, z: z * 0.5 } };
  };
}

/** Rolls straight south off the near edge. */
export const rollOff = (): Player => () => ({ x: 0, z: -1, jump: false });
export const idle = (): Player => () => IDLE;
