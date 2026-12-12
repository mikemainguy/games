import { MOVE_KEYS, createHeldKeys, sumAxes } from "@g/shell";
import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The screen-relative input from the keys held right now: x is screen right, z is screen up. */
  read(): Input;
  dispose(): void;
}

const JUMP = " ";
const GROOM = "e";

/** Arrows or WASD to walk, Space to jump (and, at the end, to let the lantern go), E to groom (@g/shell keys). */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  // Every game key is blocked, so Space and the arrows never scroll the page.
  const keys = createHeldKeys(target, { keys: [...Object.keys(MOVE_KEYS), JUMP, GROOM] });
  return {
    read: () => ({ ...sumAxes(keys.held, MOVE_KEYS, ["x", "z"]), jump: keys.held.has(JUMP), groom: keys.held.has(GROOM) }),
    dispose: keys.dispose,
  };
}
