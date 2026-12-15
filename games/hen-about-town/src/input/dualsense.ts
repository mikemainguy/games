/**
 * A PS5 DualSense controller, as browsers expose it through the Gamepad API: every button and surface
 * by name, read once per frame. Game-agnostic: it knows the controller, not what any game does with it.
 *
 * Chrome, Edge and Safari report it with the "standard" mapping (USB or Bluetooth), which fixes each control's
 * index. What the Gamepad API doesn't expose is left out: the motion sensors, the adaptive triggers' resistance,
 * the light bar and the fine haptics (those need WebHID). Touch positions on the touchpad come only from browsers
 * that report `touchEvents` (Firefox's gamepad extensions); everywhere, the touchpad's click is a button.
 */
import { SETTINGS } from "../settings";

/** Its buttons, in the standard mapping's order (button i is BUTTONS[i]). */
export const BUTTONS = [
  "cross", "circle", "square", "triangle", // the face buttons: ×, ○, □, △
  "l1", "r1", "l2", "r2", // shoulders, and the triggers as buttons (each also has an analogue value)
  "create", "options", // either side of the touchpad
  "l3", "r3", // pressing a stick in
  "up", "down", "left", "right", // the D-pad
  "ps", "touchpad", // the PS button; clicking the touchpad
  "mute", // the microphone button: past the standard mapping, so only where a browser reports it
] as const;
export type ButtonName = (typeof BUTTONS)[number];

/** How far a stick must move before it counts: they rest a little off centre. Beyond, it's rescaled from 0. */
export const DEAD_ZONE = SETTINGS.controls.deadZone;

/** The slice of the Gamepad API this reads, so tests can hand it a fake pad. */
export interface PadLike {
  readonly id: string;
  readonly connected: boolean;
  readonly mapping: string;
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean; readonly value: number }[];
  readonly touchEvents?: readonly { readonly touchId: number; readonly position: ArrayLike<number> }[];
  readonly vibrationActuator?: { playEffect(type: string, params: Record<string, number>): Promise<unknown> } | null;
}

export interface Stick {
  /** Left (-1) to right (+1). */
  readonly x: number;
  /** Up (-1) to down (+1), as the Gamepad API has it. */
  readonly y: number;
}

export interface Touch {
  readonly id: number;
  /** Across the touchpad, -1 (left) to +1 (right). */
  readonly x: number;
  /** Down the touchpad, -1 (top) to +1 (bottom). */
  readonly y: number;
}

export interface DualSenseState {
  /** A pad is connected and has been read. */
  readonly connected: boolean;
  /** It's a DualSense (rather than some other standard pad, which still reads the same way). */
  readonly dualSense: boolean;
  /** Each button held now. */
  readonly held: ReadonlySet<ButtonName>;
  /** Each button pressed since the last read. */
  readonly pressed: ReadonlySet<ButtonName>;
  /** Each button let go since the last read. */
  readonly released: ReadonlySet<ButtonName>;
  /** Each button's analogue value, 0–1 (only the triggers vary between). */
  readonly value: Readonly<Record<ButtonName, number>>;
  readonly left: Stick;
  readonly right: Stick;
  /** The triggers, 0 (out) to 1 (squeezed). */
  readonly l2: number;
  readonly r2: number;
  /** Fingers on the touchpad, where the browser reports them. */
  readonly touches: readonly Touch[];
}

const zeroValues = () => Object.fromEntries(BUTTONS.map((b) => [b, 0])) as Record<ButtonName, number>;
const NONE: ReadonlySet<ButtonName> = new Set();
export const DISCONNECTED: DualSenseState = Object.freeze({
  connected: false,
  dualSense: false,
  held: NONE,
  pressed: NONE,
  released: NONE,
  value: zeroValues(),
  left: { x: 0, y: 0 },
  right: { x: 0, y: 0 },
  l2: 0,
  r2: 0,
  touches: [],
});

const finite = (v: number | undefined) => (v !== undefined && Number.isFinite(v) ? v : 0);

/** A stick through a round dead zone: nothing inside it, then rescaled so it still reaches 1. */
export function deadZone(x: number, y: number, zone = DEAD_ZONE): Stick {
  const [fx, fy] = [finite(x), finite(y)];
  const length = Math.hypot(fx, fy);
  if (length <= zone) return { x: 0, y: 0 };
  const scale = Math.min(1, (length - zone) / (1 - zone)) / length;
  return { x: fx * scale, y: fy * scale };
}

/** Sony's USB vendor id, which browsers put in a pad's id; and the name some put there. */
export const isDualSense = (id: string) => /054c|dualsense/i.test(id);

/** Which pad to read: a connected DualSense first, else any connected pad with the standard mapping. */
export function choosePad(pads: readonly (PadLike | null)[]): PadLike | undefined {
  const live = pads.filter((p): p is PadLike => !!p && p.connected && p.mapping === "standard");
  return live.find((p) => isDualSense(p.id)) ?? live[0];
}

/** One read of a pad; `before` is what was held at the last read, for presses and releases. */
export function readPad(pad: PadLike | undefined, before: ReadonlySet<ButtonName> = NONE): DualSenseState {
  if (!pad) return before.size ? { ...DISCONNECTED, released: before } : DISCONNECTED;
  const value = zeroValues();
  const held = new Set<ButtonName>();
  BUTTONS.forEach((name, i) => {
    const b = pad.buttons[i];
    if (!b) return;
    value[name] = Math.max(0, Math.min(1, finite(b.value) || (b.pressed ? 1 : 0)));
    if (b.pressed) held.add(name);
  });
  const touches = (pad.touchEvents ?? []).map((t) => ({ id: t.touchId, x: finite(t.position[0]), y: finite(t.position[1]) }));
  return {
    connected: true,
    dualSense: isDualSense(pad.id),
    held,
    pressed: new Set([...held].filter((b) => !before.has(b))),
    released: new Set([...before].filter((b) => !held.has(b))),
    value,
    left: deadZone(finite(pad.axes[0]), finite(pad.axes[1])),
    right: deadZone(finite(pad.axes[2]), finite(pad.axes[3])),
    l2: value.l2,
    r2: value.r2,
    touches,
  };
}

export interface DualSense {
  /** Reads the pad: call once per frame. Before any button is pressed on the page, browsers report no pad. */
  poll(): DualSenseState;
  /** The last read. */
  readonly state: DualSenseState;
  /** Rumbles it: the strong (left, low) and weak (right, high) motors, 0–1, for `ms`. Where the browser can. */
  rumble(strong: number, weak: number, ms: number): void;
}

/** The pad, read through `navigator.getGamepads()` (or a stand-in for tests). */
export function createDualSense(getPads: () => readonly (PadLike | null)[] = () => (typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [])): DualSense {
  let pad: PadLike | undefined;
  let state = DISCONNECTED;
  return {
    poll() {
      pad = choosePad(getPads());
      state = readPad(pad, state.held);
      return state;
    },
    get state() {
      return state;
    },
    rumble(strong, weak, ms) {
      const clamp = (v: number) => Math.max(0, Math.min(1, finite(v)));
      pad?.vibrationActuator?.playEffect("dual-rumble", { duration: Math.max(0, ms), strongMagnitude: clamp(strong), weakMagnitude: clamp(weak) }).catch(() => undefined);
    },
  };
}
