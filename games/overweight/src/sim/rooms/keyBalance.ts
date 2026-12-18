import type { Scene } from "@babylonjs/core";
import { type Beam, createBeam } from "../beam";
import { block } from "../kit";
import { type Slider, createSlider } from "../linkage";
import { type Load, createLoad } from "../loads";
import type { Vec3 } from "../vec";

const LIMIT = 0.5;
export const KEY = {
  /** The iron counterweight on the short side: the key comes down once the bucket holds more than about 20 kg (no two crates make 20). */
  counterweight: 23.6,
  bucket: 2,
  cup: 0.5,
  key: 0.3,
} as const;

export interface KeyBalance {
  readonly beam: Beam;
  /** The bucket you load, in guides halfway along the key's arm. */
  readonly sliders: readonly Slider[];
  readonly key: Load;
  readonly parts: readonly { dispose(): void }[];
}

/**
 * The hatch key, up high on a balance by the wall. The key sits in a cup at the tip of the long arm (2 m); a bucket
 * hangs from halfway along it, at hand height, in guides; an iron counterweight hangs from the short arm (1 m) and
 * holds the key up. Load the bucket with more than the counterweight can hold and the tip comes down within reach.
 * Halfway along, a kilogram in the bucket counts for half as much as one at the tip: so it takes about 20 kg.
 */
export function createKeyBalance(scene: Scene, pivot: Vec3): KeyBalance {
  const beam = createBeam(scene, {
    name: "key beam",
    pivot,
    arms: [2, 1],
    mass: 8,
    damping: 8, // it lowers the key gently, rather than flinging it
    limit: LIMIT,
    startAngle: -LIMIT,
    hang: [
      { name: "key cup", width: 0.4, depth: 0.4, mass: KEY.cup, drop: 0.3, sides: { north: 0.22, south: 0.22, east: 0.22, west: 0.22 } },
      // An iron weight, hanging free (if it rested on anything, it would weigh nothing on the beam).
      { name: "key counterweight", width: 0.4, depth: 0.4, mass: KEY.counterweight, drop: 0.5, sides: { north: 0.4, south: 0.4, east: 0.4, west: 0.4 } },
    ],
  });
  const bucket = createSlider(scene, beam, {
    name: "key bucket",
    kind: "bucket",
    bottom: { x: pivot.x - 1, y: 0.05, z: pivot.z },
    size: { x: 1.2, y: 0, z: 1.2 },
    sides: { north: 0.9, south: 0.4, east: 0.4, west: 0.4 },
    mass: KEY.bucket,
    travel: 1.1,
    side: 0,
    along: 0.5,
    bottomAngle: LIMIT,
  });
  // A step to throw from, in front of the bucket.
  const step = block(scene, "key step", "step", { x: pivot.x - 1, y: 0.25, z: pivot.z - 0.95 }, { x: 1.2, y: 0.5, z: 0.6 });
  const cup = beam.trays[0]!.mesh.position;
  const key = createLoad(scene, { name: "hatch key", kind: "key", at: { x: cup.x, y: cup.y + 0.1, z: cup.z }, mass: KEY.key, size: 0.16 });
  return { beam, sliders: [bucket], key, parts: [beam, bucket, step, key] };
}
