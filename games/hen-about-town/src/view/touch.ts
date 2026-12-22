import { createHoldButton, createThumbStick, stickDeadZone } from "@g/shell";
import type { Input } from "../sim/input";
import { SETTINGS } from "../settings";

/** The on-screen stick's travel to a full push (pixels), and the share of it ignored on each axis. */
export const TOUCH = SETTINGS.controls.touch;

export interface TouchElements {
  /** The stick's base: dragging from it turns and walks her, as the left stick does. */
  stick: EventTarget;
  /** Held like Space: she flaps on the press and glides while it's held. */
  flap: EventTarget;
}

export interface TouchKeys {
  /** Her turn-and-walk keys from the fingers down now: x turns (right is +1), z walks (forward is +1). */
  read(): Input;
  /** Where to draw the knob, in pixels from the stick's centre. */
  readonly knob: { x: number; y: number };
  dispose(): void;
}

/**
 * Hen About Town on a phone or tablet (@g/shell's stick and button): the stick is the controller's left stick,
 * so up walks her forward, left and right turn her, and the camera stays behind her; Flap is held like Space.
 * Dragging the town itself turns the camera (the camera's own pointer input).
 */
export function createTouchKeys({ stick, flap }: TouchElements, { radius, deadZone } = TOUCH): TouchKeys {
  const thumb = createThumbStick(stick, radius);
  const button = createHoldButton(flap);
  return {
    read: () => {
      const { x, y } = stickDeadZone(thumb.read(), deadZone);
      return { x, z: y, flap: button.held };
    },
    knob: thumb.knob,
    dispose() {
      thumb.dispose();
      button.dispose();
    },
  };
}
