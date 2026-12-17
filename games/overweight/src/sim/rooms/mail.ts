import type { Scene } from "@babylonjs/core";
import { createRng } from "@g/core";
import { createBeam } from "../beam";
import { block, shell } from "../kit";
import { createSlider } from "../linkage";
import { createLoad } from "../loads";
import { type Room, disposeAll } from "../room";

const LIMIT = 0.45;
export const MAIL = {
  sack: 8,
  sacks: 5,
  door: 26,
  pan: 4,
} as const;

/**
 * The Mail Room (Shift 1, room 1). The exit door, in the back wall, hangs from the right end of a beam; on the left
 * end hangs a pan, up high while the door holds it down. Climb the mail shelf and toss sacks into the pan: once it
 * outweighs the door (three sacks), its end goes down and the door rises. Stand in the pan yourself and the door
 * opens too, but you're in the pan.
 */
export function mailRoom(scene: Scene, seed: number): Room {
  const rng = createRng(seed);
  const parts: { dispose(): void }[] = [];
  parts.push(...shell(scene, { width: 10, depth: 7, height: 5, doorways: [{ x0: 3.0, x1: 4.2, height: 1.7 }] }));
  // The mail shelf: a ledge to toss sacks up from, with a step.
  parts.push(block(scene, "mail shelf", "ledge", { x: -2.6, y: 0.5, z: 2.0 }, { x: 2.2, y: 1.0, z: 2.4 }));
  parts.push(block(scene, "shelf step", "step", { x: -2.6, y: 0.25, z: 0.45 }, { x: 1.2, y: 0.5, z: 0.7 }));

  const beam = createBeam(scene, {
    name: "mail beam",
    pivot: { x: 1.5, y: 3.29, z: 2.6 },
    arms: [2.1, 2.1],
    mass: 20,
    limit: LIMIT,
    hang: [{ name: "mail pan", width: 1.6, depth: 1.6, mass: MAIL.pan, drop: 2.6, sides: { north: 0.25, south: 0.25, east: 0.25, west: 0.25 } }, null],
  });
  parts.push(beam);
  const door = createSlider(scene, beam, {
    name: "mail door",
    kind: "door",
    bottom: { x: 3.6, y: 0.85, z: 3.5 },
    size: { x: 1.2, y: 1.7, z: 0.15 },
    mass: MAIL.door,
    travel: 1.0,
    side: 1,
    bottomAngle: -LIMIT,
  });
  parts.push(door);

  const loads = Array.from({ length: MAIL.sacks }, (_, i) =>
    createLoad(scene, { name: `sack ${i + 1}`, kind: "sack", at: { x: -4 + i * 1.3 + rng.range(-0.2, 0.2), y: 0.25, z: -1.8 + rng.range(-0.3, 0.3) }, mass: MAIL.sack, size: 0.4 }),
  );
  parts.push(...loads);

  return {
    id: "mail",
    title: "The Mail Room",
    seconds: 120,
    hint: "The door's on a beam. Make the other end heavier.",
    spawn: { x: -3.8, y: 0, z: -0.4 },
    exit: { x0: 3.0, x1: 4.2, y0: -0.5, y1: 2.5, z0: 4.0, z1: 6.5 },
    beams: [beam],
    sliders: [door],
    loads,
    snow: [],
    size: { width: 10, depth: 7, height: 5 },
    dispose: () => disposeAll(parts),
  };
}
