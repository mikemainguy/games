import type { Scene } from "@babylonjs/core";
import { createBeam } from "../beam";
import { block, shell } from "../kit";
import { createSlider } from "../linkage";
import { createLoad } from "../loads";
import { type Room, disposeAll } from "../room";

/** The mezzanine's height, and the deck's when it's up. */
const LEDGE = 2.0;
/** How far the deck sinks below it, into the cocoa. */
const SINK = 1.0;
const ARMS: [number, number] = [3.2, 1.6];
export const COCOA = {
  deck: 9,
  pan: 3.5,
  snowball: { mass: 3, radius: 0.25 },
} as const;

/**
 * The Cocoa Boiler (Shift 1, room 3): just right. Up on the mezzanine, a vat of cocoa lies between you and the exit
 * landing, and a lift-bridge deck lies sunk in it. Its beam has unequal arms: the deck on the short one, a pan on the
 * long one, hanging beside the mezzanine. Roll a snowball in the drift below and set it in the pan: the deck rises.
 * But it has to hold you up as well, so the snowball must weigh more than 16 kg, and you can't lift more than 20.
 */
export function cocoaRoom(scene: Scene): Room {
  const parts: { dispose(): void }[] = [];
  parts.push(...shell(scene, { width: 12, depth: 7, height: 6 }));
  // Steps up (+z) to the mezzanine, which runs back to the wall.
  const [mx0, mx1] = [-1.9, 0.5];
  for (const [i, top] of [0.5, 1.0, 1.5].entries()) {
    const z0 = -1.9 + i * 0.6;
    parts.push(block(scene, "stair", "step", { x: (mx0 + mx1) / 2, y: top / 2, z: z0 + 0.3 }, { x: mx1 - mx0, y: top, z: 0.6 }));
  }
  parts.push(block(scene, "mezzanine", "ledge", { x: (mx0 + mx1) / 2, y: LEDGE / 2, z: 1.9 }, { x: mx1 - mx0, y: LEDGE, z: 3.2 }));
  // The vat (x 0.5 to 3.5), the cocoa's surface at 1.2, and the landing beyond.
  parts.push(block(scene, "vat", "vat", { x: 2.0, y: 0.5, z: 0 }, { x: 3.0, y: 1.0, z: 7 }));
  parts.push(block(scene, "landing", "ledge", { x: 4.75, y: LEDGE / 2, z: 0 }, { x: 2.5, y: LEDGE, z: 7 }));

  const pivot = { x: 2.0 - ARMS[1], y: 3.2, z: 1.9 };
  const beam = createBeam(scene, {
    name: "cocoa beam",
    pivot,
    arms: ARMS,
    mass: 16,
    limit: 0.5,
    hang: [{ name: "snow pan", width: 1.6, depth: 1.4, mass: COCOA.pan, drop: 2.1, sides: { north: 0.6, south: 0.6, east: 0.15, west: 0.6 } }, null],
  });
  parts.push(beam);
  const deck = createSlider(scene, beam, {
    name: "deck",
    kind: "deck",
    bottom: { x: 2.0, y: LEDGE - SINK - 0.1, z: 1.9 },
    size: { x: 2.9, y: 0.2, z: 1.6 },
    mass: COCOA.deck,
    travel: SINK,
    side: 1,
    // The rope is short enough that the deck is three-quarters risen with the beam level, and all the way up
    // well before the beam's stop: so it holds an elf as well as the snowball.
    bottomAngle: -Math.asin((0.75 * SINK) / ARMS[1]),
  });
  parts.push(deck);

  const loads = [createLoad(scene, { name: "snowball", kind: "snowball", at: { x: -4.4, y: COCOA.snowball.radius + 0.01, z: -1.6 }, mass: COCOA.snowball.mass, size: COCOA.snowball.radius })];
  parts.push(...loads);

  return {
    id: "cocoa",
    title: "The Cocoa Boiler",
    seconds: 120,
    hint: "The deck needs a snowball heavy enough to hold you too. But can you lift it?",
    spawn: { x: -4.8, y: 0, z: 0.4 },
    exit: { x0: 4.2, x1: 6.0, y0: LEDGE - 0.2, y1: LEDGE + 2, z0: -3.5, z1: 3.5 },
    beams: [beam],
    sliders: [deck],
    loads,
    snow: [{ x0: -5.9, x1: -3.0, z0: -3.4, z1: 0.6 }],
    splash: { x0: 0.5, x1: 3.5, y0: -1, y1: LEDGE - 0.5, z0: -3.5, z1: 3.5 },
    size: { width: 12, depth: 7, height: 6 },
    dispose: () => disposeAll(parts),
  };
}
