/**
 * Which sound sources get one of the few voices: the nearest, within earshot. A source keeps its voice
 * while it stays among the nearest, so a voice doesn't jump from car to car as their distances cross.
 */

export interface Candidate<K extends number | string> {
  key: K;
  /** Squared distance to the listener. */
  d2: number;
}

/**
 * Voices for this frame: `previous` maps each voice (by index) to the source it had, `undefined` if free.
 * Returns the same shape: the nearest `voices.length` sources within `range`, each keeping its old voice where it had one.
 */
export function assignVoices<K extends number | string>(previous: readonly (K | undefined)[], candidates: readonly Candidate<K>[], range: number): (K | undefined)[] {
  const heard = candidates
    .filter((c) => c.d2 <= range * range)
    .sort((a, b) => a.d2 - b.d2)
    .slice(0, previous.length)
    .map((c) => c.key);
  const wanted = new Set(heard);
  const next = previous.map((k) => (k !== undefined && wanted.has(k) ? k : undefined));
  const placed = new Set(next);
  for (const key of heard) {
    if (placed.has(key)) continue;
    const free = next.indexOf(undefined);
    next[free] = key;
    placed.add(key);
  }
  return next;
}
