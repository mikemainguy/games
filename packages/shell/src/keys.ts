/** A key as games compare it: letters lower-cased, so Shift or Caps Lock doesn't matter; others as named ("ArrowUp", " "). */
export function keyName(event: Event): string {
  const k = (event as KeyboardEvent).key ?? "";
  return k.length === 1 ? k.toLowerCase() : k;
}

/** Esc or P toggles pause on a keyboard. */
export const isPauseKey = (key: string) => key === "Escape" || key.toLowerCase() === "p";

export interface HeldKeysOptions {
  /** The keys the game reacts to (as keyName gives them); others are ignored. */
  keys: Iterable<string>;
  /** Which of those keys stop the browser's own action (scrolling, pressing a focused button). Default: all of them. */
  preventDefault?: Iterable<string>;
}

export interface HeldKeys {
  /** The game keys held right now. */
  readonly held: ReadonlySet<string>;
  dispose(): void;
}

/** Tracks which game keys are held. Releases everything when the window loses focus, so no key sticks. */
export function createHeldKeys(target: EventTarget, { keys, preventDefault }: HeldKeysOptions): HeldKeys {
  const known = new Set(keys);
  const blocked = new Set(preventDefault ?? known);
  const held = new Set<string>();
  const down = (event: Event) => {
    const k = keyName(event);
    if (!known.has(k)) return;
    held.add(k);
    if (blocked.has(k)) event.preventDefault();
  };
  const up = (event: Event) => held.delete(keyName(event));
  const clear = () => held.clear();
  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  target.addEventListener("blur", clear);
  return {
    held,
    dispose() {
      target.removeEventListener("keydown", down);
      target.removeEventListener("keyup", up);
      target.removeEventListener("blur", clear);
    },
  };
}

/** Sums the axes of the held keys, e.g. arrows and WASD: opposite keys cancel out. */
export function sumAxes<A extends string>(held: Iterable<string>, axes: Readonly<Record<string, Partial<Record<A, number>>>>, names: readonly A[]): Record<A, number> {
  const total = Object.fromEntries(names.map((n) => [n, 0])) as Record<A, number>;
  for (const k of held) for (const n of names) total[n] += axes[k]?.[n] ?? 0;
  return total;
}

/** Arrows and WASD as screen axes: x is screen right, z is screen up. */
export const MOVE_KEYS: Readonly<Record<string, { x?: number; z?: number }>> = {
  ArrowLeft: { x: -1 },
  a: { x: -1 },
  ArrowRight: { x: 1 },
  d: { x: 1 },
  ArrowUp: { z: 1 },
  w: { z: 1 },
  ArrowDown: { z: -1 },
  s: { z: -1 },
};
