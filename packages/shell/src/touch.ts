/** What the touch helpers read from a pointer event, so tests can dispatch plain events. */
interface PointerLike {
  pointerId: number;
  clientX: number;
  clientY: number;
  preventDefault(): void;
}

type Listeners = [EventTarget, string, (event: Event) => void][];

/** Listens with `preventDefault()` first (no scrolling, zooming or long-press menus) and remembers it for dispose. */
function listen(listeners: Listeners, target: EventTarget, name: string, handler: (p: PointerLike) => void) {
  const wrapped = (event: Event) => {
    const p = event as unknown as PointerLike;
    p.preventDefault();
    handler(p);
  };
  target.addEventListener(name, wrapped);
  listeners.push([target, name, wrapped]);
}

const unlisten = (listeners: Listeners) => {
  for (const [target, name, handler] of listeners) target.removeEventListener(name, handler);
};

export interface ThumbStick {
  /** How far it's pushed, each axis -1 to 1: x is screen right, y is screen up. */
  read(): { x: number; y: number };
  /** Where to draw the knob, in CSS pixels from the stick's centre (y down). */
  readonly knob: { x: number; y: number };
  dispose(): void;
}

/**
 * An on-screen thumb-stick on `base`. It's pushed by how far the finger has moved from where it landed:
 * `radius` pixels is all the way. It follows one finger, captured so sliding off the circle keeps it,
 * and springs back when that finger lifts.
 */
export function createThumbStick(base: EventTarget, radius = 48): ThumbStick {
  let finger: { id: number; x: number; y: number } | undefined;
  const knob = { x: 0, y: 0 };
  const listeners: Listeners = [];
  listen(listeners, base, "pointerdown", (p) => {
    finger = { id: p.pointerId, x: p.clientX, y: p.clientY };
    (base as { setPointerCapture?: (id: number) => void }).setPointerCapture?.(p.pointerId);
  });
  listen(listeners, base, "pointermove", (p) => {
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
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) listen(listeners, base, name, lift);
  return {
    read: () => ({ x: knob.x / radius, y: (0 - knob.y) / radius }), // 0 - y: no -0 at rest
    knob,
    dispose: () => unlisten(listeners),
  };
}

export interface HoldButton {
  /** A finger is on it now. */
  readonly held: boolean;
  dispose(): void;
}

/** An on-screen button held like a key: down while a finger is on it, up when it lifts or slides off. */
export function createHoldButton(target: EventTarget): HoldButton {
  let held = false;
  const listeners: Listeners = [];
  listen(listeners, target, "pointerdown", () => (held = true));
  for (const name of ["pointerup", "pointercancel", "pointerleave"]) listen(listeners, target, name, () => (held = false));
  return {
    get held() {
      return held;
    },
    dispose: () => unlisten(listeners),
  };
}

/** Each axis's dead zone: travel under `zone` reads 0, and the rest is rescaled so the rim is still 1. */
export function stickDeadZone({ x, y }: { x: number; y: number }, zone: number): { x: number; y: number } {
  const axis = (v: number) => (Math.abs(v) <= zone ? 0 : (Math.sign(v) * (Math.abs(v) - zone)) / (1 - zone));
  return { x: axis(x), y: axis(y) };
}
