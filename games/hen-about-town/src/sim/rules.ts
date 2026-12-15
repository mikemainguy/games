/** Small pure rules shared by the sim's modules. */
import type { Vec2 } from "./layout";

export const TICKS_PER_SECOND = 60;

/** The way something moving at (x, z) faces, as a yaw (0 faces +z, clockwise from above). */
export const yawOf = (v: Vec2) => Math.atan2(v.x, v.z);
