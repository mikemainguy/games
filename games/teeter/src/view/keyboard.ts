import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The input for the current tick, from the keys held right now. The sim acts on presses of turn and drop. */
  read(): Input;
  dispose(): void;
}

const AXES: Record<string, Partial<Pick<Input, "x" | "z">>> = {
  ArrowLeft: { x: -1 },
  a: { x: -1 },
  ArrowRight: { x: 1 },
  d: { x: 1 },
  ArrowUp: { z: 1 },
  w: { z: 1 },
  ArrowDown: { z: -1 },
  s: { z: -1 },
};
const TURNS: Record<string, -1 | 1> = { q: -1, e: 1 };
const DROP = " ";

/** Arrows or WASD move, Q/E turn, Space drops. Releases everything when the window loses focus. */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  const held = new Set<string>();
  const key = (event: Event) => {
    const k = (event as KeyboardEvent).key;
    return k.length === 1 ? k.toLowerCase() : k;
  };
  const known = (k: string) => AXES[k] !== undefined || TURNS[k] !== undefined || k === DROP;
  const down = (event: Event) => {
    if (!known(key(event))) return;
    held.add(key(event));
    if (key(event) === DROP) event.preventDefault(); // Space would scroll or press a focused button
  };
  const up = (event: Event) => held.delete(key(event));
  const clear = () => held.clear();

  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  target.addEventListener("blur", clear);

  return {
    read() {
      const input: Input = { x: 0, z: 0, turn: 0, drop: held.has(DROP) };
      let turn = 0;
      for (const k of held) {
        input.x += AXES[k]?.x ?? 0;
        input.z += AXES[k]?.z ?? 0;
        turn += TURNS[k] ?? 0;
      }
      input.turn = turn > 0 ? 1 : turn < 0 ? -1 : 0;
      return input;
    },
    dispose() {
      target.removeEventListener("keydown", down);
      target.removeEventListener("keyup", up);
      target.removeEventListener("blur", clear);
    },
  };
}
