import type { Scene } from "@babylonjs/core";
import { type Beam, createBeam } from "../beam";
import { type Slider, createSlider } from "../linkage";
import { type Load, crateEdge, createLoad } from "../loads";
import type { Vec3 } from "../vec";

const LIMIT = 0.5;
export const KEY = {
  /** The key's cup, cast iron: at the tip of the 2 m arm it outweighs the empty bucket on the 1 m arm. */
  cup: 4,
  key: 0.3,
  bucket: 2,
  /** The crate that holds the key up, in the bucket: the heaviest. */
  crate: 19,
} as const;

export interface KeyBalance {
  readonly beam: Beam;
  /** The bucket, in guides at the end of the short arm. */
  readonly sliders: readonly Slider[];
  /** The crate holding the key up, and the key. */
  readonly loads: readonly Load[];
  readonly parts: readonly { dispose(): void }[];
}

/**
 * The hatch key, up high on a balance running front to back along the left wall. The key sits in a heavy iron cup
 * at the tip of the long arm (2 m, toward the front); on the short arm (1 m, at the back) hangs a bucket, low down,
 * with the heaviest crate in it, and that holds the key up. Lift the crate out and the cup comes down within reach;
 * but you'll want that crate for the lift. (Put something over about 6 kg back and the key goes up again.)
 */
export function createKeyBalance(scene: Scene, pivot: Vec3): KeyBalance {
  const beam = createBeam(scene, {
    name: "key beam",
    pivot,
    arms: [2, 1],
    yaw: -Math.PI / 2, // along the wall: the key's arm to the front, the bucket's to the back
    mass: 8,
    limit: LIMIT,
    startAngle: -LIMIT,
    damping: 8, // it lowers the key gently, rather than flinging it
    hang: [{ name: "key cup", width: 0.4, depth: 0.4, mass: KEY.cup, drop: 0.3, sides: { north: 0.22, south: 0.22, east: 0.22, west: 0.22 } }, null],
  });
  // Its stop is set below where it hangs, so the bucket always hangs from the beam: resting on a stop, it (and the
  // crate in it) would weigh nothing on the beam.
  const bucket = createSlider(scene, beam, {
    name: "key bucket",
    kind: "bucket",
    bottom: { x: pivot.x, y: pivot.y - 1.95, z: pivot.z + 0.9 },
    size: { x: 0.9, y: 0, z: 0.9 },
    sides: { north: 0.35, south: 0.35, east: 0.35, west: 0.5 },
    mass: KEY.bucket,
    travel: 1.2,
    side: 1,
    bottomAngle: -LIMIT - 0.15,
  });
  const floor = bucket.mesh.position;
  const edge = crateEdge(KEY.crate);
  const crate = createLoad(scene, { name: `${KEY.crate} kg crate`, kind: "crate", at: { x: floor.x, y: floor.y + edge / 2 + 0.02, z: floor.z }, mass: KEY.crate, size: edge });
  const cup = beam.trays[0]!.mesh.position;
  const key = createLoad(scene, { name: "hatch key", kind: "key", at: { x: cup.x, y: cup.y + 0.1, z: cup.z }, mass: KEY.key, size: 0.16 });
  return { beam, sliders: [bucket], loads: [crate, key], parts: [beam, bucket, crate, key] };
}
