import type { Input } from "../sim/input";

export interface TouchElements {
  /** The joystick's base: dragging from it walks, like the arrow keys. */
  stick: EventTarget;
  /** Held like Space: a jump, and at the end the lantern. */
  jump: EventTarget;
  /** Held like E. */
  groom: EventTarget;
}

export interface TouchInput {
  /** The screen-relative input from the fingers down right now: x is screen right, z is screen up. */
  read(): Input;
  /** Where to draw the knob, in pixels from the stick's centre. */
  readonly knob: { x: number; y: number };
  dispose(): void;
}

interface PointerLike {
  pointerId: number;
  clientX: number;
  clientY: number;
  preventDefault(): void;
}

/**
 * A thumb-stick and two hold buttons for phones. A full push (`radius` pixels from where the
 * finger landed) is full speed; nothing punishes hurrying, so there's no fine control to need.
 */
export function createTouchInput({ stick, jump, groom }: TouchElements, radius = 48): TouchInput {
  let finger: { id: number; x: number; y: number } | undefined;
  const knob = { x: 0, y: 0 };
  const held = { jump: false, groom: false };
  const listeners: [EventTarget, string, (event: Event) => void][] = [];
  const on = (target: EventTarget, name: string, handler: (p: PointerLike) => void) => {
    const wrapped = (event: Event) => {
      const p = event as unknown as PointerLike;
      p.preventDefault(); // no scrolling, zooming or long-press menus
      handler(p);
    };
    target.addEventListener(name, wrapped);
    listeners.push([target, name, wrapped]);
  };

  on(stick, "pointerdown", (p) => {
    finger = { id: p.pointerId, x: p.clientX, y: p.clientY };
    // Keep the thumb's moves coming even when it slides off the circle.
    (stick as { setPointerCapture?: (id: number) => void }).setPointerCapture?.(p.pointerId);
  });
  on(stick, "pointermove", (p) => {
    if (!finger || p.pointerId !== finger.id) return;
    const dx = p.clientX - finger.x;
    const dy = p.clientY - finger.y;
    const scale = Math.min(1, radius / Math.max(1e-9, Math.hypot(dx, dy)));
    knob.x = dx * scale;
    knob.y = dy * scale;
  });
  const lift = (p: PointerLike) => {
    if (finger && p.pointerId !== finger.id) return;
    finger = undefined;
    knob.x = 0;
    knob.y = 0;
  };
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) on(stick, name, lift);
  for (const [target, key] of [
    [jump, "jump"],
    [groom, "groom"],
  ] as const) {
    on(target, "pointerdown", () => (held[key] = true));
    for (const name of ["pointerup", "pointercancel", "pointerleave"]) on(target, name, () => (held[key] = false));
  }

  return {
    read: () => ({ x: knob.x / radius, z: (0 - knob.y) / radius, jump: held.jump, groom: held.groom }),
    knob,
    dispose() {
      for (const [target, name, handler] of listeners) target.removeEventListener(name, handler);
    },
  };
}

/** Keys and touch together: the walks add (the sim clamps to unit length), buttons are either. */
export const combineInputs = (a: Input, b: Input): Input => ({ x: a.x + b.x, z: a.z + b.z, jump: a.jump || b.jump, groom: a.groom || b.groom });
