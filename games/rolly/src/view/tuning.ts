import { MAX_CORNER, MIN_CORNER } from "../sim/outline";

export { MAX_CORNER, MIN_CORNER };

/**
 * The terrain's corner radius from the page's query string, e.g. `?corner=0.7`, for trying looks
 * in the browser. Undefined (the default, CORNER) when absent or not a number; clamped to [MIN_CORNER, MAX_CORNER].
 */
export function cornerFromUrl(search: string): number | undefined {
  const raw = new URLSearchParams(search).get("corner");
  if (raw === null || raw.trim() === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? Math.min(MAX_CORNER, Math.max(MIN_CORNER, value)) : undefined;
}
