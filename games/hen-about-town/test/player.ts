import type { Input } from "../src/sim/input";
import { PLACES, type Vec3, distance2 } from "../src/sim/layout";
import { CLEAR_TICKS } from "../src/sim/signal";
import { KINDS, LANES, front } from "../src/sim/traffic";
import type { World } from "../src/sim/world";

/**
 * A step of a scripted route: walk to a point, to where an item lies (by index), to a wandering neighbour, or to a
 * chick (by index, wherever it's wandered) till it joins her; or wait at the curb till it's safe.
 */
export type Leg = { to: [number, number] } | { fetch: number } | { meet: string } | { chick: number } | { wait: "walk" } | { wait: "gap"; x: number };

/** Safe to cross Elm Lane at x: nothing in its lanes will reach x within this long. */
const GAP_SECONDS = 4.5;

export function gapClear(world: World, x: number): boolean {
  return world.vehicles.every((v) => {
    const lane = LANES[v.lane]!;
    if (lane.stopAt !== undefined) return true; // Mill Road has the signal
    const d = lane.dir * x - front(v);
    return d < -KINDS[v.kind].length - 2 || d > v.v * GAP_SECONDS + 3;
  });
}

/** Walks the route, a leg at a time: steering straight for each point, waiting at the curb when told. */
export function routePlayer(route: readonly Leg[]) {
  let i = 0;
  return (world: World): Input => {
    const feet: Vec3 = world.hen.feet();
    for (;;) {
      const leg = route[i];
      if (!leg) return { x: 0, z: 0, flap: false };
      if ("chick" in leg) {
        const c = world.chicks[leg.chick]!;
        if (c.state === "following" || c.state === "home") {
          i++;
          continue;
        }
        const d = distance2(feet, c) || 1;
        return { x: (c.x - feet.x) / d, z: (c.z - feet.z) / d, flap: false };
      }
      if ("meet" in leg) {
        const who = PLACES[leg.meet]!; // wherever they've wandered to
        const d = distance2(feet, who);
        if (d < 1.2) {
          i++;
          continue;
        }
        return { x: (who.x - feet.x) / d, z: (who.z - feet.z) / d, flap: false };
      }
      if ("fetch" in leg || "to" in leg) {
        const lying = "fetch" in leg ? world.errands.items[leg.fetch] : undefined;
        if (lying && (lying.state === "carried" || lying.state === "done" || !lying.at)) {
          i++;
          continue;
        }
        const [x, z] = "to" in leg ? leg.to : [lying!.at!.x, lying!.at!.z];
        const d = distance2(feet, { x, z });
        if (d < 0.45) {
          i++;
          continue;
        }
        return { x: (x - feet.x) / d, z: (z - feet.z) / d, flap: false };
      }
      const go = leg.wait === "walk" ? world.signal.walk && world.signal.remaining > CLEAR_TICKS + 200 : gapClear(world, leg.x);
      if (!go) return { x: 0, z: 0, flap: false };
      i++;
    }
  };
}

/** The whole day, by the crosswalk and the gaps: every delivery, every chick home. */
export const DAY_ROUTE: Leg[] = [
  { to: [0, -9] },
  { to: [0, -4.6] },
  { wait: "walk" },
  { to: [0, 4.6] },
  { to: [6, 11.6] }, // where the first chick was lost
  { chick: 0 }, // wherever it's got to
  { to: [-12, 12] },
  { to: [-20, 11.8] }, // Barnaby: the letter, and the seed
  { to: [-12, 12] },
  { to: [-12, 29] },
  { wait: "gap", x: -12 },
  { to: [-12, 37.2] }, // where the second chick was lost
  { chick: 1 },
  { to: [-12, 38.5] }, // back on the sidewalk
  { to: [14, 38.5] },
  { to: [16.5, 43.4] }, // Gertrude: the seed, and the megaphone
  { to: [17, 41] },
  { to: [27, 41] }, // where the third chick was lost
  { chick: 2 },
  { to: [30, 37.6] },
  { wait: "gap", x: 30 },
  { to: [30, 28.6] },
  { to: [30, 12] },
  { to: [-12, 12] },
  { to: [-20, 11.8] }, // Barnaby: his megaphone back
  { to: [-27, 12] },
  { to: [-28, 22.6] }, // Corvin: the tin can
  { to: [-27, 12] },
  { to: [-12, 12] },
  { to: [0, 4.6] },
  { wait: "walk" },
  { to: [0, -4.6] },
  { to: [0, -9] },
  { meet: "billy" }, // Billy: the can, wherever he's wandered
  { fetch: 4 }, // the mug, wherever it is today
  { to: [-3, -17] }, // round her yard's fence (the mug can be out in the field, south-east)
  { to: [-10, -17] }, // her yard's gate
  { to: [-10, -21] }, // through it, home: the mug, and the chicks
];
