import { MOVE_KEYS, createHeldKeys, sumAxes } from "@g/shell";
import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The input for the current tick, from the keys held right now. */
  read(): Input;
  dispose(): void;
}

/** Arrow keys or WASD → Input. @g/shell tracks the held keys and releases them when the window loses focus. */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  const keys = createHeldKeys(target, { keys: Object.keys(MOVE_KEYS) });
  return {
    read: () => sumAxes(keys.held, MOVE_KEYS, ["x", "z"]),
    dispose: keys.dispose,
  };
}
