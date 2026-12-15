import type { Input } from "../sim/input";
import { SETTINGS } from "../settings";

/** How fast Left and Right turn Mabel, radians a second: a full turn in about two seconds. */
export const TURN_RATE = SETTINGS.controls.turnRate;

export interface Steering {
  /** The way she faces, as a yaw (0 faces +z). */
  readonly heading: number;
  /** Each sim tick: turns by the keys' x (right turns clockwise from above) and walks by their z along the heading. */
  step(keys: Input, ms: number): Input;
  reset(heading: number): void;
}

/** Turn-and-walk keys (as in For Punch): Left and Right turn her, Up and Down walk her forward and back. */
export function createSteering(heading = 0): Steering {
  return {
    get heading() {
      return heading;
    },
    step(keys, ms) {
      heading += Math.max(-1, Math.min(1, keys.x)) * TURN_RATE * (ms / 1000);
      const walk = Math.max(-1, Math.min(1, keys.z));
      return { ...keys, x: Math.sin(heading) * walk, z: Math.cos(heading) * walk };
    },
    reset(h) {
      heading = h;
    },
  };
}

/** The ArcRotateCamera alpha that looks over the shoulder of something facing `heading`. */
export const alphaBehind = (heading: number) => Math.atan2(-Math.cos(heading), -Math.sin(heading));
