import { MOVE_KEYS, createHeldKeys, sumAxes } from "@g/shell";
import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The input for the current tick, from the keys held right now. The sim acts on presses of turn and drop. */
  read(): Input;
  dispose(): void;
}

const TURNS: Record<string, { turn: number }> = { q: { turn: -1 }, e: { turn: 1 } };
const DROP = " ";

/** Arrows or WASD move, Q/E turn, Space drops. Releases everything when the window loses focus (@g/shell). */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  // Only Space is blocked: it would scroll or press a focused button.
  const keys = createHeldKeys(target, { keys: [...Object.keys(MOVE_KEYS), ...Object.keys(TURNS), DROP], preventDefault: [DROP] });
  return {
    read() {
      const { x, z } = sumAxes(keys.held, MOVE_KEYS, ["x", "z"]);
      const { turn } = sumAxes(keys.held, TURNS, ["turn"]);
      return { x, z, turn: Math.sign(turn) as Input["turn"], drop: keys.held.has(DROP) };
    },
    dispose: keys.dispose,
  };
}
