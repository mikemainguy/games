import { BUTTONS, type PadLike } from "../src/input/dualsense";

export const DUALSENSE_ID = "DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)";

/** A fake pad in the standard mapping: `held` buttons pressed, `values` analogue, `axes` the sticks. */
export function fakePad({ id = DUALSENSE_ID, held = [] as string[], values = {} as Record<string, number>, axes = [0, 0, 0, 0], mapping = "standard", touches = undefined as PadLike["touchEvents"], actuator = undefined as PadLike["vibrationActuator"] } = {}): PadLike {
  return {
    id,
    connected: true,
    mapping,
    axes,
    buttons: BUTTONS.slice(0, 18).map((name) => ({ pressed: held.includes(name), value: values[name] ?? (held.includes(name) ? 1 : 0) })),
    touchEvents: touches,
    vibrationActuator: actuator,
  };
}
