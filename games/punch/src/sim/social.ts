import type { Monkey } from "./monkey";
import { APPROACH_RADIUS, GROOM_MAX_SPEED, canGroom, groomedTrust, horizontalDistance, horizontalSpeed } from "./rules";
import { type TroopMonkey, isFriend } from "./troop";

export interface SocialResult {
  /** The monkey Punch groomed this tick. */
  grooming: number | undefined;
  /** Monkeys Punch came near for the first time this tick. */
  approached: number[];
  /** The monkey whose trust just filled: it becomes a friend. */
  befriended: number | undefined;
}

/**
 * After the physics step: coming near a shy monkey is noticed (once each), and grooming the nearest
 * shy monkey beside Punch builds its trust. There's no friction (dec-2wc4h9x): rushing in costs nothing,
 * and trust never falls.
 */
export function applySocialRules(punch: Monkey, troop: readonly TroopMonkey[], groom: boolean): SocialResult {
  const result: SocialResult = { grooming: undefined, approached: [], befriended: undefined };
  const at = punch.feet();
  const canSit = groom && punch.grounded && horizontalSpeed(punch.velocity) < GROOM_MAX_SPEED;
  let nearest = Infinity;

  troop.forEach((m, i) => {
    if (isFriend(m)) return;
    const feet = m.body.feet();
    const distance = horizontalDistance(at, feet);
    if (!m.noticed && distance < APPROACH_RADIUS) {
      m.noticed = true;
      result.approached.push(i);
    }
    if (canSit && m.body.grounded && canGroom(distance, feet.y - at.y) && distance < nearest) {
      nearest = distance;
      result.grooming = i;
    }
  });

  if (result.grooming !== undefined) {
    const m = troop[result.grooming]!;
    m.trust = groomedTrust(m.trust);
    if (m.trust >= 1) result.befriended = result.grooming;
  }
  return result;
}
