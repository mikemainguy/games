import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The input for the current tick, from the keys held right now. */
  read(): Input;
  dispose(): void;
}

const AXES: Record<string, Partial<Input>> = {
  ArrowLeft: { x: -1 },
  a: { x: -1 },
  ArrowRight: { x: 1 },
  d: { x: 1 },
  ArrowUp: { z: 1 },
  w: { z: 1 },
  ArrowDown: { z: -1 },
  s: { z: -1 },
};

/** Arrow keys or WASD → Input. Releases everything when the window loses focus. */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  const held = new Set<string>();
  const key = (event: Event) => {
    const k = (event as KeyboardEvent).key;
    return k.length === 1 ? k.toLowerCase() : k;
  };
  const down = (event: Event) => {
    if (AXES[key(event)]) held.add(key(event));
  };
  const up = (event: Event) => held.delete(key(event));
  const clear = () => held.clear();

  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  target.addEventListener("blur", clear);

  return {
    read() {
      const input = { x: 0, z: 0 };
      for (const k of held) {
        const axis = AXES[k];
        input.x += axis?.x ?? 0;
        input.z += axis?.z ?? 0;
      }
      return input;
    },
    dispose() {
      target.removeEventListener("keydown", down);
      target.removeEventListener("keyup", up);
      target.removeEventListener("blur", clear);
    },
  };
}
