import type { Mesh } from "@babylonjs/core";
import type { Punch } from "./punch";
import type { Vec3 } from "./rules";
import { type TroopMonkey, isFriend } from "./troop";

/** What the view may read about a monkey. */
export interface MonkeyState {
  readonly mesh: Mesh;
  readonly velocity: Readonly<Vec3>;
  readonly grounded: boolean;
}

export interface TroopState extends MonkeyState {
  readonly home: Vec3;
  /** 0 to 1. */
  readonly trust: number;
  readonly friend: boolean;
}

export const stateOf = (punch: Punch): MonkeyState => ({
  mesh: punch.body.mesh,
  velocity: punch.body.velocity,
  get grounded() {
    return punch.body.grounded;
  },
});

export const troopStateOf = (m: TroopMonkey): TroopState => ({
  mesh: m.body.mesh,
  velocity: m.body.velocity,
  home: m.home,
  get grounded() {
    return m.body.grounded;
  },
  get trust() {
    return m.trust;
  },
  get friend() {
    return isFriend(m);
  },
});

