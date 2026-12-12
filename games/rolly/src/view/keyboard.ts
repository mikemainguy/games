import { MOVE_KEYS, createHeldKeys, sumAxes } from "@g/shell";
import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The screen-relative input from the keys held right now: x is screen right, z is screen up. */
  read(): Input;
  dispose(): void;
}

const JUMP = " ";

/** Arrows or WASD to roll, Space to jump. Releases everything when the window loses focus (@g/shell). */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  // Every game key is blocked, so Space and the arrows never scroll the page.
  const keys = createHeldKeys(target, { keys: [...Object.keys(MOVE_KEYS), JUMP] });
  return {
    read: () => ({ ...sumAxes(keys.held, MOVE_KEYS, ["x", "z"]), jump: keys.held.has(JUMP) }),
    dispose: keys.dispose,
  };
}
