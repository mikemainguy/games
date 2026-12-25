import type { Scene } from "@babylonjs/core";
import { createRng } from "@g/core";
import { ELF } from "../elf";
import { block, shell } from "../kit";
import { createLoad } from "../loads";
import { createRamp, onRamp } from "../ramp";
import { type Box3, type Fireplace, type Room, disposeAll } from "../room";
import { weightText } from "../units";

export const WRAPPING = {
  ice: 42,
  iron: 5,
  present: 15,
  presents: 2,
  stick: 2,
  sticks: 3,
  /** The loft's floor, with the door out at its back (m). */
  loft: 3.15,
} as const;

/** The ramp: a 9 m plank on a trestle, tipping 0.34 rad either way; its ends then rest at the floor and the loft. */
const PIVOT = { x: 0, y: 1.6, z: 2.0 };
const ARM = 4.5;
const LIMIT = 0.34;
const BIN = { length: 1.4, depth: 1.1, wall: 0.4 };
const WIDTH = 1.2;
/** The middle of each end's bin, on the ramp. */
const binAt = (side: -1 | 1, up: number) => ({ x: side * (ARM - BIN.length / 2), y: 0.075 + up, z: -WIDTH / 2 - BIN.depth / 2 });

/** Where the sticks lie (a little jitter from the seed): by the front, under the window, and at the far side. */
const STICKS = [
  { x: 3.8, z: -2.6 },
  { x: -1.4, z: -2.8 },
  { x: 2.6, z: -0.6 },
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
 * The Wrapping Room (Shift 1, room 2): a ramp, the wrong way round. The door is up on a loft, and a 9 m plank on a
 * trestle could reach it, but a 42 kg block of ice in the bin at its loft end holds that end down; a 5 kg iron weight
 * in the bin at the other end, up out of reach, can't win yet. In the cold the ice melts too slowly for the clock:
 * gather the three sticks into the fireplace, take the match off its stool and light the fire, and the warm room melts
 * it four times as fast, until the ramp tips over to the loft. Then climb it, but you weigh 30 kg, and past the
 * trestle your weight tips it back unless the low end's bin is loaded too: the two 15 kg presents will do it.
 */
export function wrappingRoom(scene: Scene, seed: number): Room {
  const rng = createRng(seed);
  const parts: { dispose(): void }[] = [];
  parts.push(...shell(scene, { width: 11, depth: 7, height: 5.5, doorways: [{ x0: 4.6, x1: 5.4, sill: WRAPPING.loft, height: WRAPPING.loft + 1.7 }] }));
  // The loft in the back corner, the door out at its back; the ramp's top end comes to rest against its edge.
  parts.push(block(scene, "loft", "ledge", { x: 5.04, y: WRAPPING.loft / 2, z: 2.0 }, { x: 0.92, y: WRAPPING.loft, z: 3.0 }));

  // The ramp starts as the ice holds it: door end down, the other end up out of reach.
  const ramp = createRamp(scene, { name: "wrapping ramp", pivot: PIVOT, arm: ARM, width: WIDTH, mass: 20, limit: LIMIT, startAngle: -LIMIT, bin: BIN });
  parts.push(ramp, block(scene, "trestle", "ledge", { x: PIVOT.x, y: 0.65, z: PIVOT.z }, { x: 0.3, y: 1.3, z: 0.3 }));
  const inBin = (side: -1 | 1, local: { x: number; y: number; z: number }) => {
    const c = binAt(side, local.y);
    return onRamp(PIVOT, -LIMIT, { x: c.x + local.x, y: c.y, z: c.z + local.z });
  };

  const loads = [
    createLoad(scene, { name: "ice", kind: "ice", at: inBin(1, { x: 0, y: 0.42, z: 0 }), mass: WRAPPING.ice, size: 0.78 }),
    createLoad(scene, { name: "iron weight", kind: "crate", at: inBin(-1, { x: -0.45, y: 0.22, z: 0.2 }), mass: WRAPPING.iron, size: 0.4 }),
    ...Array.from({ length: WRAPPING.presents }, (_, i) =>
      createLoad(scene, { name: `present ${i + 1}`, kind: "present", at: { x: 4.8 + rng.range(-0.2, 0.2), y: 0.25, z: -0.6 - i * 1.1 + rng.range(-0.15, 0.15) }, mass: WRAPPING.present, size: 0.45 }),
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
    seconds: 150,
    hint: `The ice holds the ramp down at the wrong end, and it's freezing: light the fire. You weigh ${weightText(ELF.mass)}: mind the ramp doesn't tip as you climb.`,
    spawn: { x: -2.2, y: 0, z: -1.2 },
    exit: { x0: 4.6, x1: 5.4, y0: WRAPPING.loft - 0.5, y1: 6, z0: 3.6, z1: 6 },
    beams: [ramp],
    sliders: [],
    loads,
    fireplace,
    snow: [],
    size: { width: 11, depth: 7, height: 5.5 },
    dispose: () => disposeAll(parts),
  };
}
