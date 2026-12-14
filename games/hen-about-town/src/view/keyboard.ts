import { MOVE_KEYS, createHeldKeys, sumAxes } from "@g/shell";
import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The keys held now: x turns (right is +1), z walks (forward is +1), flap is Space. */
  read(): Input;
  dispose(): void;
}

const FLAP = " ";

/** Arrows or WASD to turn and walk, Space to flap (@g/shell keys). */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  // Every game key is blocked, so Space and the arrows never scroll the page.
  const keys = createHeldKeys(target, { keys: [...Object.keys(MOVE_KEYS), FLAP] });
  return {
    read: () => ({ ...sumAxes(keys.held, MOVE_KEYS, ["x", "z"]), flap: keys.held.has(FLAP) }),
    dispose: keys.dispose,
  };
}
