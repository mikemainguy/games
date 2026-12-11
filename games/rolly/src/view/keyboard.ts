import type { Input } from "../sim/input";

export interface KeyboardInput {
  /** The screen-relative input from the keys held right now: x is screen right, z is screen up. */
  read(): Input;
  dispose(): void;
}

const AXES: Record<string, { x?: number; z?: number }> = {
  ArrowLeft: { x: -1 },
  a: { x: -1 },
  ArrowRight: { x: 1 },
  d: { x: 1 },
  ArrowUp: { z: 1 },
  w: { z: 1 },
  ArrowDown: { z: -1 },
  s: { z: -1 },
};
const JUMP = " ";

/** Arrows or WASD to roll, Space to jump. Releases everything when the window loses focus. */
export function createKeyboardInput(target: EventTarget): KeyboardInput {
  const held = new Set<string>();
  const key = (event: Event) => {
    const k = (event as KeyboardEvent).key;
    return k.length === 1 ? k.toLowerCase() : k;
  };
  const isGameKey = (k: string) => k === JUMP || AXES[k] !== undefined;
  const down = (event: Event) => {
    if (!isGameKey(key(event))) return;
    held.add(key(event));
    event.preventDefault(); // no page scrolling on Space or the arrows
  };
  const up = (event: Event) => held.delete(key(event));
  const clear = () => held.clear();

  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  target.addEventListener("blur", clear);

  return {
    read() {
      const input = { x: 0, z: 0, jump: held.has(JUMP) };
      for (const k of held) {
        input.x += AXES[k]?.x ?? 0;
        input.z += AXES[k]?.z ?? 0;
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
