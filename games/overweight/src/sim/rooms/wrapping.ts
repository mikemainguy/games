import type { Scene } from "@babylonjs/core";
import { createRng } from "@g/core";
import { createBeam } from "../beam";
import { shell } from "../kit";
import { createSlider } from "../linkage";
import { createLoad } from "../loads";
import { type Room, disposeAll } from "../room";

const LIMIT = 0.5;
export const WRAPPING = {
  ice: 45,
  present: 5,
  presents: 2,
  heater: 6,
  counterweight: 30,
  door: 20,
  pan: 4,
} as const;

/**
 * The Wrapping Room (Shift 1, room 2): too much weight. The exit door hangs by a rod from a beam whose end carries a
 * pan, and the pan is loaded: two presents and a block of ice too heavy to lift. The far end's basket, out of reach,
 * holds the counterweight. Unload the presents, then melt the ice until the door's side is the lighter one. On its
 * own it melts too slowly for the clock: carry the cocoa pot over to warm it, and mind the pot's own weight.
 */
export function wrappingRoom(scene: Scene, seed: number): Room {
  const rng = createRng(seed);
  const parts: { dispose(): void }[] = [];
  parts.push(...shell(scene, { width: 11, depth: 7, height: 5.5, doorways: [{ x0: 0.6, x1: 1.8, height: 1.7 }] }));

  const beam = createBeam(scene, {
    name: "wrapping beam",
    pivot: { x: -0.5, y: 3.34, z: 2.4 },
    arms: [3.0, 3.0],
    mass: 20,
    limit: LIMIT,
    hang: [
      { name: "counterweight basket", width: 1.2, depth: 1.2, mass: 4, drop: 1.0, sides: { north: 0.6, south: 0.6, east: 0.6, west: 0.6 } },
      { name: "wrapping pan", width: 1.5, depth: 1.5, mass: WRAPPING.pan, drop: 1.8, sides: { north: 0.2, south: 0.2, east: 0.2, west: 0.2 } },
    ],
  });
  parts.push(beam);
  const [basket, pan] = [beam.trays[0]!.mesh.position, beam.trays[1]!.mesh.position];
  const door = createSlider(scene, beam, {
    name: "wrapping door",
    kind: "door",
    bottom: { x: 1.2, y: 0.85, z: 3.5 },
    size: { x: 1.2, y: 1.7, z: 0.15 },
    mass: WRAPPING.door,
    travel: 1.1,
    side: 1,
    along: 1.7 / 3.0,
    bottomAngle: -LIMIT,
  });
  parts.push(door);

  const loads = [
    createLoad(scene, { name: "counterweight", kind: "crate", at: { x: basket.x, y: basket.y + 0.3, z: basket.z }, mass: WRAPPING.counterweight, size: 0.55 }),
    createLoad(scene, { name: "ice", kind: "ice", at: { x: pan.x + 0.2, y: pan.y + 0.45, z: pan.z }, mass: WRAPPING.ice, size: 0.8 }),
    ...Array.from({ length: WRAPPING.presents }, (_, i) =>
      createLoad(scene, { name: `present ${i + 1}`, kind: "present", at: { x: pan.x - 0.45, y: pan.y + 0.25 + i * 0.42, z: pan.z + rng.range(-0.2, 0.2) }, mass: WRAPPING.present, size: 0.38 }),
    ),
    createLoad(scene, { name: "cocoa pot", kind: "heater", at: { x: -4.4, y: 0.2, z: -2.2 }, mass: WRAPPING.heater, size: 0.4 }),
  ];
  parts.push(...loads);

  return {
    id: "wrapping",
    title: "The Wrapping Room",
    seconds: 120,
    hint: "Too heavy! Lighten the door's side. Warm cocoa melts ice.",
    spawn: { x: -2.2, y: 0, z: -1.2 },
    exit: { x0: 0.6, x1: 1.8, y0: -0.5, y1: 2.5, z0: 4.0, z1: 6.5 },
    beams: [beam],
    sliders: [door],
    loads,
    snow: [],
    size: { width: 11, depth: 7, height: 5.5 },
    dispose: () => disposeAll(parts),
  };
}
