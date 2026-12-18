import type { Scene } from "@babylonjs/core";
import { createRng } from "@g/core";
import { createBeam } from "../beam";
import { block, shell } from "../kit";
import { createSlider } from "../linkage";
import { createLoad } from "../loads";
import { type Box3, type Fireplace, type Room, disposeAll } from "../room";

const LIMIT = 0.5;
export const WRAPPING = {
  ice: 45,
  present: 5,
  presents: 2,
  stick: 2,
  sticks: 3,
  counterweight: 30,
  door: 20,
  pan: 4,
} as const;

/** Where the sticks lie (a little jitter from the seed): by the front, under the window, and at the far side. */
const STICKS = [
  { x: 3.8, z: -2.6 },
  { x: -1.4, z: -2.8 },
  { x: 4.6, z: 0.8 },
];
/** The mantel's top (m): high enough to carry a stick in under it. */
const MANTEL = 1.6;
/** The match's stool, beside the fireplace. */
const STOOL = { x: -4.9, y: 0.9, z: -2.2 };

/** A stone fireplace in the left wall: a hearth between two cheeks, a mantel over it and the chimney breast above. */
function createFireplace(scene: Scene): { parts: { dispose(): void }[]; fireplace: Fireplace } {
  const [x0, x1, z0, z1] = [-5.5, -4.4, -1.5, -0.3];
  const parts = [
    block(scene, "hearth cheek", "ledge", { x: (x0 + x1) / 2, y: (MANTEL - 0.15) / 2, z: z0 - 0.125 }, { x: x1 - x0, y: MANTEL - 0.15, z: 0.25 }),
    block(scene, "hearth cheek", "ledge", { x: (x0 + x1) / 2, y: (MANTEL - 0.15) / 2, z: z1 + 0.125 }, { x: x1 - x0, y: MANTEL - 0.15, z: 0.25 }),
    block(scene, "match stool", "shelf", { x: STOOL.x, y: STOOL.y / 2, z: STOOL.z }, { x: 0.5, y: STOOL.y, z: 0.5 }),
    block(scene, "mantel", "shelf", { x: (x0 + x1) / 2 + 0.1, y: MANTEL - 0.075, z: (z0 + z1) / 2 }, { x: x1 - x0 + 0.2, y: 0.15, z: z1 - z0 + 0.6 }),
    block(scene, "chimney breast", "ledge", { x: x0 + 0.4, y: (MANTEL + 5.5) / 2, z: (z0 + z1) / 2 }, { x: 0.8, y: 5.5 - MANTEL, z: z1 - z0 + 0.5 }),
  ];
  const hearth: Box3 = { x0, x1, y0: -0.5, y1: MANTEL - 0.2, z0, z1 };
  let lit = false;
  const fireplace: Fireplace = {
    hearth,
    sticks: WRAPPING.sticks,
    reach: 1.7,
    get lit() {
      return lit;
    },
    light() {
      lit = true;
    },
  };
  return { parts, fireplace };
}

/**
 * The Wrapping Room (Shift 1, room 2): too much weight. The exit door hangs by a rod from a beam whose end carries a
 * pan, and the pan is loaded: two presents and a block of ice too heavy to lift. The far end's basket, out of reach,
 * holds the counterweight. Unload the presents, then melt the ice until the door's side is the lighter one. In the
 * cold it melts too slowly for the clock: gather the three sticks into the fireplace, take the match off its stool,
 * and light the fire. A warm room melts it four times as fast.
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
    // It starts where it settles, door side down, so nothing's thrown out of the pan.
    startAngle: -LIMIT,
    hang: [
      { name: "counterweight basket", width: 1.2, depth: 1.2, mass: 4, drop: 1.0, sides: { north: 0.6, south: 0.6, east: 0.6, west: 0.6 } },
      null,
    ],
  });
  parts.push(beam);
  const basket = beam.trays[0]!.mesh.position;
  // The pan runs in guides, so unloading it can't set it swinging into the door's frame.
  const panSlider = createSlider(scene, beam, {
    name: "wrapping pan",
    kind: "bucket",
    bottom: { x: 2.3, y: 0.05, z: 2.4 },
    size: { x: 1.5, y: 0, z: 1.5 },
    sides: { north: 0.2, south: 0.2, east: 0.2, west: 0.2 },
    mass: WRAPPING.pan,
    travel: 2.8,
    side: 1,
    bottomAngle: -LIMIT,
  });
  parts.push(panSlider);
  const pan = panSlider.mesh.position;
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
    ...STICKS.map((at, i) =>
      createLoad(scene, { name: `stick ${i + 1}`, kind: "stick", at: { x: at.x + rng.range(-0.3, 0.3), y: 0.08, z: at.z + rng.range(-0.2, 0.2) }, mass: WRAPPING.stick, size: 0.7 }),
    ),
    createLoad(scene, { name: "match", kind: "match", at: { x: STOOL.x, y: STOOL.y + 0.08, z: STOOL.z }, mass: 0.05, size: 0.14 }),
  ];
  parts.push(...loads);
  const { parts: hearthParts, fireplace } = createFireplace(scene);
  parts.push(...hearthParts);

  return {
    id: "wrapping",
    title: "The Wrapping Room",
    seconds: 120,
    hint: "Too heavy! Lighten the door's side. And it's freezing: light the fire.",
    spawn: { x: -2.2, y: 0, z: -1.2 },
    exit: { x0: 0.6, x1: 1.8, y0: -0.5, y1: 2.5, z0: 4.0, z1: 6.5 },
    beams: [beam],
    sliders: [door, panSlider],
    loads,
    fireplace,
    snow: [],
    size: { width: 11, depth: 7, height: 5.5 },
    dispose: () => disposeAll(parts),
  };
}
