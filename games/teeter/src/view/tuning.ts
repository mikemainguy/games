/** `?seed=123` replays one run; otherwise each run gets a fresh seed from `random` (a view concern, not the sim's). */
export function seedFromUrl(search: string, random: () => number): number {
  const value = Number(new URLSearchParams(search).get("seed") ?? Number.NaN);
  return Number.isInteger(value) && value >= 0 ? value >>> 0 : Math.floor(random() * 2 ** 32);
}
