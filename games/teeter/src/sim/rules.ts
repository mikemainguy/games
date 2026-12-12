/** Pure game rules: plain numbers in, decisions out. No Babylon, so they test in isolation. */

export interface Point2 {
  x: number;
  z: number;
}

export const GRAVITY = 9.81;
/** The platform: a disc this wide and thick, centred on the pivot at the origin. */
export const PLATFORM_RADIUS = 4;
export const PLATFORM_THICKNESS = 0.4;
export const PLATFORM_TOP = PLATFORM_THICKNESS / 2;
/** The platform never tips further than this. */
export const MAX_TILT_DEGREES = 25;
/**
 * Below this a block has left the platform. The rim at full tilt is at about
 * -1.5, so a block resting on a tipped platform never counts as fallen.
 */
export const FALL_Y = -3;

/** How far from the centre the dropper can go, and how fast it moves (units per tick at full input). */
export const DROPPER_REACH = 3.5;
export const DROPPER_SPEED = 4 / 60;
/** The gap between the tower's top and the bottom of the hanging block, unless the world is given another. */
export const DROP_CLEARANCE = 0.6;

/** A dropped block has settled once it has been quiet this long, or after the time limit. */
export const SETTLE_TICKS = 30;
export const SETTLE_LIMIT_TICKS = 180;
export const QUIET_SPEED = 0.08;
export const QUIET_SPIN = 0.15;

/** The spring that pulls the platform back toward level, and its damping. */
export const SPRING = 250;
export const DAMPING = 200;
/**
 * The spring stiffens with the stack's weight times its height, so a tall
 * centred tower stands; weight off centre still tips it.
 */
export const STACK_SUPPORT = 1.2;

export const hasFallen = (y: number) => y < FALL_Y;

/** Moves the dropper by the input, keeping it within reach of the centre. */
export function moveDropper(at: Point2, input: Point2): Point2 {
  const x = at.x + input.x * DROPPER_SPEED;
  const z = at.z + input.z * DROPPER_SPEED;
  const distance = Math.hypot(x, z);
  if (distance <= DROPPER_REACH) return { x, z };
  const scale = DROPPER_REACH / distance;
  return { x: x * scale, z: z * scale };
}

/** Where the hanging block's centre sits: clear of the tower's top. */
export const dropperY = (towerTop: number, halfHeight: number, gap = DROP_CLEARANCE) =>
  Math.max(towerTop, PLATFORM_TOP) + gap + halfHeight;

/** Counts quiet ticks in a row; any movement starts the count again. */
export const quietTicks = (count: number, speed: number, spin: number) =>
  speed < QUIET_SPEED && spin < QUIET_SPIN ? count + 1 : 0;

/** Has the last dropped block settled? */
export const isSettled = (quiet: number, sinceDrop: number) => quiet >= SETTLE_TICKS || sinceDrop >= SETTLE_LIMIT_TICKS;

/** The tower's height above the platform's top, from the tops of the blocks on it. */
export const towerHeight = (tops: readonly number[]) => Math.max(0, ...tops.map((top) => top - PLATFORM_TOP));

/** Heights are shown in centimetres: 1 unit is 1 metre. */
export const toCentimetres = (units: number) => Math.round(units * 100);

/** The stack's weight times its height above the pivot, summed over blocks: how hard it leans when tipped. */
export const stackMoment = (blocks: readonly { mass: number; y: number }[]) =>
  blocks.reduce((sum, { mass, y }) => sum + mass * GRAVITY * Math.max(0, y), 0);

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * The torque that pulls the platform back toward level: proportional to the
 * sine of the tilt, about the axis that turns its up vector back to vertical,
 * minus damping on its spin. Only the tipping axes (x and z) are used.
 */
export function springTorque(up: Vec3, spin: Vec3, moment: number): Vec3 {
  const k = SPRING + STACK_SUPPORT * moment;
  return { x: -up.z * k - spin.x * DAMPING, y: 0, z: up.x * k - spin.z * DAMPING };
}

/** The platform's tilt in degrees, from the vertical part of its up vector. */
export const tiltDegrees = (upY: number) => (Math.acos(Math.max(-1, Math.min(1, upY))) * 180) / Math.PI;
