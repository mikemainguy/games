/** The camera's default distance from the ball, and how close and far zoom may take it. */
export const CAMERA_RADIUS = 22;
export const MIN_RADIUS = 2.5;
export const MAX_RADIUS = 34;
/** How much one key press zooms: about 20%. */
const KEY_STEP = 1.2;

const clamp = (r: number) => Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, r));

/** The distance after a wheel or trackpad-pinch scroll of `deltaY` pixels: down (positive) zooms out, smoothly. */
export function zoomByWheel(radius: number, deltaY: number): number {
  return clamp(radius * Math.exp(deltaY * 0.002));
}

/** The distance after a zoom key: + (or =) in, - out, 0 back to the default. Undefined for any other key. */
export function zoomByKey(radius: number, key: string): number | undefined {
  if (key === "+" || key === "=") return clamp(radius / KEY_STEP);
  if (key === "-" || key === "_") return clamp(radius * KEY_STEP);
  if (key === "0") return CAMERA_RADIUS;
  return undefined;
}
