import type { Input } from "../sim/input";

/** How fast Left and Right turn Punch, in radians a second: a full turn in about 2.4 s. */
export const TURN_RATE = 2.6;

export interface Steering {
  /** The way Punch faces, as a yaw (0 faces +z, like `yawOf`). */
  readonly heading: number;
  /** Each sim tick: turns by the keys' x (right turns clockwise from above) and walks by their z along the heading. */
  step(keys: Input, ms: number): Input;
  /** A new day: face this way. */
  reset(heading: number): void;
}

/**
 * Turn-and-walk keys, the keyboard's controls: Left and Right turn Punch, Up and Down walk him forward and back,
 * the way he faces. The result is in world axes, like any other input, so the sim never knows (pri-w7jevfq).
 */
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

/** The heading that faces where a camera at `alpha` looks. */
export const headingFrom = (alpha: number) => Math.atan2(-Math.cos(alpha), -Math.sin(alpha));
