import { type Input, IDLE } from "../src/sim/input";
import type { World } from "../src/sim/world";

/** A scripted player for a whole run. Make a fresh one per run: players keep state. */
export type Player = (tick: number, world: World) => Input;

/**
 * Moves the dropper to each spot in turn (the spot for the n-th block is
 * spots[n % length]) and drops there as soon as it arrives.
 */
export function dropAt(spots: readonly (readonly [number, number])[]): Player {
  let pressed = false;
  return (_tick, world) => {
    const [x, z] = spots[world.blocks.length % spots.length]!;
    const dx = x - world.dropper.x;
    const dz = z - world.dropper.z;
    const there = Math.hypot(dx, dz) < 0.05;
    const drop = there && world.hanging !== undefined && !pressed;
    pressed = drop;
    return { x: Math.max(-1, Math.min(1, dx * 15)), z: Math.max(-1, Math.min(1, dz * 15)), turn: 0, drop };
  };
}

/** Drops every block on the centre: a straight tower. */
export const stackCentre = () => dropAt([[0, 0]]);
/** Drops every block at the right-hand rim: the platform tips and they slide off. */
export const dropAtRim = () => dropAt([[3.5, 0]]);
export const idle = (): Player => () => IDLE;
