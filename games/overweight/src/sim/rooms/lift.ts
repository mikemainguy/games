import type { Scene } from "@babylonjs/core";
import { createRng } from "@g/core";
import { createBeam } from "../beam";
import { ELF } from "../elf";
import { block, shell } from "../kit";
import { createSlider } from "../linkage";
import { crateEdge, createLoad } from "../loads";
import { type Lock, type Room, disposeAll } from "../room";
import { shuffled } from "../rules";
import { weightText } from "../units";
import { createKeyBalance } from "./keyBalance";

const LIMIT = 0.45;
export const LIFT = {
  /**
   * The crates on the lift (kg). The 19 kg one starts as the key balance's counterweight (keyBalance.ts). The
   * lift's bucket needs more than 31 kg under an elf: 19 + 14, or all four of these.
   */
  crates: [4, 7, 10, 14],
  deck: 6,
  bucket: 5,
  /** The lift deck's top at the bottom, and the loft's floor (m). */
  deckTop: 1.2,
  loft: 3.2,
} as const;

/**
 * The Chimney Lift (room 1). The way out is a hatch off a loft, too high to jump to. A lift deck, piled with
 * crates, hangs by a rope from one end of a beam in the chimney; from the other end hangs a counterweight bucket,
 * right beside the deck. Stand on the deck and the bucket has to outweigh you (30 kg) and everything left on the
 * deck: throw the light crates off, put the heavy ones in the bucket, and ride up. But the hatch is locked, and its
 * key is up on a second balance along the left wall (keyBalance.ts), held there by the heaviest crate.
 */
export function liftRoom(scene: Scene, seed: number): Room {
  const rng = createRng(seed);
  const parts: { dispose(): void }[] = [];
  const size = { width: 10, depth: 6, height: 7 };
  parts.push(...shell(scene, { ...size, doorways: [{ x0: 3.0, x1: 4.2, sill: LIFT.loft, height: LIFT.loft + 1.8 }] }));
  // The loft, with the hatch out at its back.
  parts.push(block(scene, "loft", "ledge", { x: 3.625, y: LIFT.loft / 2, z: 1.75 }, { x: 2.75, y: LIFT.loft, z: 2.5 }));
  // Two low steps up to it, low enough to climb with a crate in your arms.
  parts.push(block(scene, "lift step", "step", { x: 0.6, y: 0.4, z: 0.55 }, { x: 1.0, y: 0.8, z: 0.6 }));
  parts.push(block(scene, "lift step", "step", { x: 0.6, y: 0.2, z: -0.05 }, { x: 1.0, y: 0.4, z: 0.6 }));

  const beam = createBeam(scene, {
    name: "chimney beam",
    pivot: { x: 0.2, y: 5.6, z: 1.95 },
    arms: [1.8, 1.8],
    mass: 20,
    limit: LIMIT,
    startAngle: -LIMIT,
    hang: [null, null],
  });
  parts.push(beam);
  const deck = createSlider(scene, beam, {
    name: "lift deck",
    kind: "deck",
    bottom: { x: 0.7, y: LIFT.deckTop - 0.1, z: 1.95 },
    size: { x: 3.0, y: 0.2, z: 2.0 },
    mass: LIFT.deck,
    travel: 1.5,
    side: 1,
    bottomAngle: -LIMIT,
    hook: { x: 1.3, y: 0.1, z: 0 },
  });
  // The bucket, in its own guides beside the deck: it rides down as the deck rides up.
  const bucket = createSlider(scene, beam, {
    name: "counterweight bucket",
    kind: "bucket",
    bottom: { x: -1.45, y: 0, z: 1.95 },
    size: { x: 0.9, y: 0, z: 1.4 },
    sides: { north: 0.5, south: 0.5, east: 0.3, west: 0.9 },
    mass: LIFT.bucket,
    travel: 1.6,
    side: 0,
    bottomAngle: LIMIT,
  });
  parts.push(deck, bucket);

  // The crates sit on the deck, along its back, in an order the seed picks.
  const top = deck.mesh.position.y + 0.1;
  const loads = shuffled(LIFT.crates, rng).map((kg, i) => {
    const edge = crateEdge(kg);
    return createLoad(scene, { name: `${kg} kg crate`, kind: "crate", at: { x: -0.3 + i * 0.7, y: top + edge / 2 + 0.02, z: 2.4 }, mass: kg, size: edge });
  });
  parts.push(...loads);

  const balance = createKeyBalance(scene, { x: -4.4, y: 2.6, z: -0.4 });
  parts.push(...balance.parts);

  // The hatch, shut in its doorway until the elf gets there with the key.
  let hatch: { dispose(): void } | undefined = block(scene, "hatch", "door", { x: 3.6, y: LIFT.loft + 0.9, z: size.depth / 2 + 0.15 }, { x: 1.2, y: 1.8, z: 0.3 });
  parts.push({ dispose: () => hatch?.dispose() });
  const lock: Lock = {
    at: { x: 3.6, y: LIFT.loft + 0.4, z: size.depth / 2 - 0.4 },
    reach: 1.0,
    get locked() {
      return hatch !== undefined;
    },
    unlock() {
      hatch?.dispose();
      hatch = undefined;
    },
  };

  return {
    id: "lift",
    title: "The Chimney Lift",
    seconds: 150,
    hint: `The hatch is locked, and its key is up on the balance by the wall. You weigh ${weightText(ELF.mass)}: the lift's bucket has to outweigh you.`,
    spawn: { x: -2.4, y: 0, z: -1.6 },
    exit: { x0: 3.0, x1: 4.2, y0: LIFT.loft - 0.5, y1: 6, z0: 3.2, z1: 5.5 },
    beams: [beam, balance.beam],
    sliders: [deck, bucket, ...balance.sliders],
    loads: [...loads, ...balance.loads],
    lock,
    snow: [],
    size,
    dispose: () => disposeAll(parts),
  };
}
