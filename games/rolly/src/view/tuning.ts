import { numberParam } from "@g/shell";
import { MAX_CORNER, MIN_CORNER } from "../sim/outline";

export { MAX_CORNER, MIN_CORNER };

/**
 * The terrain's corner radius from the page's query string, e.g. `?corner=0.7`, for trying looks
 * in the browser. Undefined (the default, CORNER) when absent or not a number; clamped to [MIN_CORNER, MAX_CORNER].
 */
export const cornerFromUrl = (search: string): number | undefined => numberParam(search, "corner", { min: MIN_CORNER, max: MAX_CORNER });
