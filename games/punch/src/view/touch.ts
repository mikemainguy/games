import { createHoldButton, createThumbStick } from "@g/shell";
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

/**
 * A thumb-stick and two hold buttons for phones (@g/shell's). A full push (`radius` pixels from where the
 * finger landed) is full speed; nothing punishes hurrying, so there's no fine control to need.
 */
export function createTouchInput({ stick, jump, groom }: TouchElements, radius = 48): TouchInput {
  const thumb = createThumbStick(stick, radius);
  const held = { jump: createHoldButton(jump), groom: createHoldButton(groom) };
  return {
    read: () => {
      const { x, y } = thumb.read();
      return { x, z: y, jump: held.jump.held, groom: held.groom.held };
    },
    knob: thumb.knob,
    dispose() {
      thumb.dispose();
      held.jump.dispose();
      held.groom.dispose();
    },
  };
}

/** Keys and touch together: the walks add (the sim clamps to unit length), buttons are either. */
export const combineInputs = (a: Input, b: Input): Input => ({ x: a.x + b.x, z: a.z + b.z, jump: a.jump || b.jump, groom: a.groom || b.groom });
