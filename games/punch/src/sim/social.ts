import type { Monkey } from "./monkey";
import {
  GROOM_MAX_SPEED,
  STARTLE_COOLDOWN_TICKS,
  canGroom,
  groomedTrust,
  horizontalDistance,
  horizontalSpeed,
  startledTrust,
  startles,
} from "./rules";
import { type TroopMonkey, hopAway, isFriend } from "./troop";

export interface SocialResult {
  /** The monkey Punch groomed this tick. */
  grooming: number | undefined;
  /** Monkeys Punch startled this tick. */
  startled: number[];
  /** The monkey whose trust just filled: it becomes a friend. */
  befriended: number | undefined;
}

/**
 * After the physics step: rushing past a shy monkey startles it (it loses trust and hops away),
 * and grooming the nearest shy monkey beside Punch builds its trust. Friends are past all that.
 */
export function applySocialRules(punch: Monkey, troop: readonly TroopMonkey[], groom: boolean): SocialResult {
  const result: SocialResult = { grooming: undefined, startled: [], befriended: undefined };
  const at = punch.feet();
  const speed = horizontalSpeed(punch.velocity);
  const canSit = groom && punch.grounded && speed < GROOM_MAX_SPEED;
  let nearest = Infinity;

  troop.forEach((m, i) => {
    if (isFriend(m)) return;
    if (m.calm > 0) m.calm--;
    const feet = m.body.feet();
    const distance = horizontalDistance(at, feet);
    const dy = feet.y - at.y;
    if (m.calm === 0 && startles(distance, dy, speed)) {
      m.trust = startledTrust(m.trust);
      m.calm = STARTLE_COOLDOWN_TICKS;
      hopAway(m.body, at);
      result.startled.push(i);
    } else if (canSit && m.body.grounded && canGroom(distance, dy) && distance < nearest) {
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
