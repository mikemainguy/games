/** Switches read from the page's query string (dec-j3y1m43): off unless the URL turns them on. */

export interface NumberParamOptions {
  /** Out-of-range values are clamped to these. */
  min?: number;
  max?: number;
  /** Reject anything that isn't a whole number. */
  integer?: boolean;
}

/** `?name=1.5` as a number; undefined when absent, blank or not a number, so the caller's default applies. */
export function numberParam(search: string, name: string, { min = -Infinity, max = Infinity, integer = false }: NumberParamOptions = {}): number | undefined {
  const raw = new URLSearchParams(search).get(name);
  if (raw === null || raw.trim() === "") return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || (integer && !Number.isInteger(value))) return undefined;
  return Math.min(max, Math.max(min, value));
}

/** `?seed=123` replays one run; otherwise a fresh 32-bit seed from `random` (a view concern, never the sim's). */
export function seedParam(search: string, random: () => number): number {
  const raw = new URLSearchParams(search).get("seed");
  const value = raw === null || raw.trim() === "" ? Number.NaN : Number(raw);
  return Number.isInteger(value) && value >= 0 ? value >>> 0 : Math.floor(random() * 2 ** 32);
}
