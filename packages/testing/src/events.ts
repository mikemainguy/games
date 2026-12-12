/** A keyboard event for headless tests: `keyEvent("keydown", "ArrowUp")`. Cancelable, so preventDefault can be checked. */
export const keyEvent = (type: "keydown" | "keyup", key: string): Event =>
  Object.assign(new Event(type, { cancelable: true }), { key });

/** A pointer event for headless tests, at client (x, y). */
export const pointerEvent = (type: string, x: number, y: number, pointerId = 1): Event =>
  Object.assign(new Event(type), { clientX: x, clientY: y, pointerId });
