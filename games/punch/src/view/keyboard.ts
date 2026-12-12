import { MOVE_KEYS, createHeldKeys, sumAxes } from "@g/shell";
import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The screen-relative input from the keys held right now: x is screen right, z is screen up. */
  read(): Input;
  dispose(): void;
}

const JUMP = " ";
const GROOM = "e";
const TIPTOE = "Shift";
/** Tiptoeing walks at this part of full speed: slow enough never to startle anyone. */
export const TIPTOE_SPEED = 0.4;

/** Arrows or WASD to walk, Shift to tiptoe, Space to jump, E to groom. Releases everything when the window loses focus (@g/shell). */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  // Every game key but Shift is blocked, so Space and the arrows never scroll the page.
  const keys = createHeldKeys(target, { keys: [...Object.keys(MOVE_KEYS), JUMP, GROOM, TIPTOE], preventDefault: [...Object.keys(MOVE_KEYS), JUMP, GROOM] });
  return {
    read: () => {
      const { x, z } = sumAxes(keys.held, MOVE_KEYS, ["x", "z"]);
      const pace = keys.held.has(TIPTOE) ? TIPTOE_SPEED : 1;
      return { x: x * pace, z: z * pace, jump: keys.held.has(JUMP), groom: keys.held.has(GROOM) };
    },
    dispose: keys.dispose,
  };
}
