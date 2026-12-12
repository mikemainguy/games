import type { Input } from "../sim/input";
import { DROPPER_SPEED } from "../sim/rules";

export interface PointerInput {
  /** This tick's share of the dragging, plus a one-tick press for each Turn or Drop button tap. */
  read(): Input;
  /** A Turn or Drop button was tapped: the next read presses it. */
  turn(): void;
  drop(): void;
  dispose(): void;
}

interface PointerLike {
  pointerId: number;
  clientX: number;
  clientY: number;
}

/**
 * Dragging anywhere on `target` moves the dropper with the pointer: the
 * distance dragged (in world units, `unitsPerPixel`) is paid out to the sim at
 * no more than the dropper's top speed each tick. Screen right is world +x,
 * screen up is world +z.
 */
export function createPointerInput(target: EventTarget, unitsPerPixel: () => number): PointerInput {
  let owed = { x: 0, z: 0 };
  let at: { id: number; x: number; y: number } | undefined;
  let pending = { turn: false, drop: false };

  const down = (event: Event) => {
    const p = event as unknown as PointerLike;
    at = { id: p.pointerId, x: p.clientX, y: p.clientY };
  };
  const move = (event: Event) => {
    const p = event as unknown as PointerLike;
    if (!at || p.pointerId !== at.id) return;
    const scale = unitsPerPixel();
    owed = { x: owed.x + (p.clientX - at.x) * scale, z: owed.z - (p.clientY - at.y) * scale };
    at = { id: at.id, x: p.clientX, y: p.clientY };
  };
  const up = () => {
    at = undefined;
  };
  const events: [string, (event: Event) => void][] = [
    ["pointerdown", down],
    ["pointermove", move],
    ["pointerup", up],
    ["pointercancel", up],
  ];
  for (const [name, handler] of events) target.addEventListener(name, handler);

  const pay = (amount: number) => Math.max(-1, Math.min(1, amount / DROPPER_SPEED));

  return {
    read() {
      const x = pay(owed.x);
      const z = pay(owed.z);
      owed = { x: owed.x - x * DROPPER_SPEED, z: owed.z - z * DROPPER_SPEED };
      const input: Input = { x, z, turn: pending.turn ? 1 : 0, drop: pending.drop };
      pending = { turn: false, drop: false };
      return input;
    },
    turn: () => {
      pending.turn = true;
    },
    drop: () => {
      pending.drop = true;
    },
    dispose() {
      for (const [name, handler] of events) target.removeEventListener(name, handler);
    },
  };
}

/** Keys and pointer together: movement adds up (clamped by the sim), and either can press. */
export function combineInputs(a: Input, b: Input): Input {
  return { x: a.x + b.x, z: a.z + b.z, turn: a.turn !== 0 ? a.turn : b.turn, drop: a.drop || b.drop };
}
