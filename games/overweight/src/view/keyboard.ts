import { MOVE_KEYS, createHeldKeys, keyName, sumAxes } from "@g/shell";
import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The input for the current tick, from the keys held right now. Grab is true once for each press of E. */
  read(): Input;
  dispose(): void;
}

const JUMP = " ";
const GRAB = "e";

/** Arrows or WASD to walk, Space to jump (held: hop again on landing), E to pick up or put down (once per press). */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  const keys = createHeldKeys(target, { keys: [...Object.keys(MOVE_KEYS), JUMP, GRAB] });
  // Count presses rather than watch the key, so a quick tap between two ticks still counts.
  let presses = 0;
  const down = (event: Event) => {
    if (keyName(event) === GRAB && !(event as KeyboardEvent).repeat) presses++;
  };
  const blur = () => (presses = 0);
  target.addEventListener("keydown", down);
  target.addEventListener("blur", blur);
  return {
    read() {
      const { x, z } = sumAxes(keys.held, MOVE_KEYS, ["x", "z"]);
      const grab = presses > 0;
      if (grab) presses--;
      return { x, z, jump: keys.held.has(JUMP), grab };
    },
    dispose() {
      keys.dispose();
      target.removeEventListener("keydown", down);
      target.removeEventListener("blur", blur);
    },
  };
}
