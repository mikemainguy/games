import type { Scene } from "@babylonjs/core";
import { createRng } from "@g/core";
import { shuffled } from "../rules";
import { createBeam } from "../beam";
import { block, shell } from "../kit";
import { createLoad } from "../loads";
import { type Room, disposeAll } from "../room";
import { kgOf } from "../units";

/**
 * Weights here are whole pounds, as the labels show them (the sim weighs in kg). They're all even, so any load but
 * the allowance is at least 2 lbs (0.9 kg) off, outside the ±0.6 kg band: only the allowance exactly is green.
 * 52 lbs is 22 + 18 + 12, or 18 + 16 + 12 + 6 (the old 26 kg puzzle, doubled).
 */
export const WEIGH = {
  /** The sleigh's allowance (lbs): the pallet has to carry this, give or take the band. */
  targetLbs: 52,
  /** How far the needle may sit from level (radians): about ±0.6 kg (±1.3 lbs). */
  band: 0.03,
  /** The presents (lbs). */
  presentLbs: [6, 10, 12, 16, 18, 22],
  /** Each tray (kg). */
  pan: 4,
} as const;

/**
 * The Weigh Station (the Toy Testing Hall's last stage, cut down for the first release): the sleigh's cargo
 * pallet hangs from a scale. The scale's ends hang below its pivot, so it doesn't tip all the way: its needle
 * (the beam's angle) shows how far off the load is. Pick presents by their labels until the needle sits in the green,
 * then ring the dispatch bell. Ringing it when it's off just bonks.
 */
export function weighRoom(scene: Scene, seed: number): Room {
  const rng = createRng(seed);
  const parts: { dispose(): void }[] = [];
  parts.push(...shell(scene, { width: 10, depth: 7, height: 5 }));
  parts.push(block(scene, "bell stand", "step", { x: 4.1, y: 0.15, z: -1.6 }, { x: 0.9, y: 0.3, z: 0.9 }));
  // The loading step: stand on it to reach over the pallet's rim.
  parts.push(block(scene, "loading step", "step", { x: 0.75, y: 0.3, z: 1.8 }, { x: 0.8, y: 0.6, z: 1.6 }));

  const beam = createBeam(scene, {
    name: "scale",
    pivot: { x: 0.5, y: 2.75, z: 1.8 },
    arms: [1.6, 1.6],
    sag: 0.5,
    damping: 12,
    mass: 20,
    limit: 0.35,
    hang: [
      { name: "allowance basket", width: 1.1, depth: 1.1, mass: WEIGH.pan, drop: 1.4, sides: { north: 0.6, south: 0.6, east: 0.6, west: 0.6 } },
      { name: "sleigh pallet", width: 1.6, depth: 1.6, mass: WEIGH.pan, drop: 1.8, sides: { north: 0.5, south: 0.5, east: 0.6, west: 0.2 } },
    ],
  });
  parts.push(beam);
  const basket = beam.trays[0]!.mesh.position;
  const order = shuffled(WEIGH.presentLbs, rng);
  const loads = [
    createLoad(scene, { name: "allowance", kind: "crate", at: { x: basket.x, y: basket.y + 0.35, z: basket.z }, mass: kgOf(WEIGH.targetLbs), size: 0.6 }),
    ...order.map((lbs, i) =>
      createLoad(scene, { name: `present ${lbs} lbs`, kind: "present", at: { x: -4.4 + i * 1.1, y: 0.25, z: -2.6 }, mass: kgOf(lbs), size: 0.3 + kgOf(lbs) * 0.012 }),
    ),
  ];
  parts.push(...loads);

  return {
    id: "weigh",
    title: "The Weigh Station",
    seconds: 180,
    hint: "Load the sleigh's pallet till the needle's in the green, then ring the bell.",
    spawn: { x: -2, y: 0, z: 0.5 },
    exit: { x0: 99, x1: 99, y0: 99, y1: 99, z0: 99, z1: 99 },
    beams: [beam],
    sliders: [],
    loads,
    snow: [],
    gauge: { beam, target: 0, band: WEIGH.band },
    bell: { x0: 3.5, x1: 4.7, y0: 0, y1: 2, z0: -2.2, z1: -1.0 },
    size: { width: 10, depth: 7, height: 5 },
    dispose: () => disposeAll(parts),
  };
}
