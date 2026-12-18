import type { Scene } from "@babylonjs/core";
import type { Beam } from "./beam";
import type { Rect } from "./growth";
import type { Load } from "./loads";
import type { Slider } from "./linkage";
import type { Vec3 } from "./vec";

export type RoomId = "lift" | "wrapping" | "cocoa" | "weigh";

/** An axis-aligned box: the exit, the bell. */
export interface Box3 {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export const inBox = (b: Box3, p: Vec3) => p.x >= b.x0 && p.x <= b.x1 && p.y >= b.y0 && p.y <= b.y1 && p.z >= b.z0 && p.z <= b.z1;

/** A scale's reading: where its needle (the beam's angle) has to sit, within `band` either side of `target`. */
export interface Gauge {
  beam: Beam;
  target: number;
  band: number;
}

/** A locked exit: it opens when the elf reaches `at` with the key in its pocket. */
export interface Lock {
  readonly at: Vec3;
  readonly reach: number;
  readonly locked: boolean;
  unlock(): void;
}

/** A fireplace: it lights when the elf reaches it with a match, once its hearth holds enough sticks; lit, it warms the room. */
export interface Fireplace {
  /** Inside this is in the hearth. */
  readonly hearth: Box3;
  /** How many sticks it takes. */
  readonly sticks: number;
  /** The elf lights it from within this far of the hearth's middle (m). */
  readonly reach: number;
  readonly lit: boolean;
  light(): void;
}

export interface Room {
  readonly id: RoomId;
  readonly title: string;
  /** Its cuckoo clock (s). */
  readonly seconds: number;
  /** A line of help on the wall. */
  readonly hint: string;
  readonly spawn: Vec3;
  readonly exit: Box3;
  readonly beams: readonly Beam[];
  readonly sliders: readonly Slider[];
  readonly loads: readonly Load[];
  /** Where snowballs gather snow. */
  readonly snow: readonly Rect[];
  /** Inside this is a splash in the cocoa: the room starts again. */
  readonly splash?: Box3;
  /** The weigh station's scale and dispatch bell, if it has them. */
  readonly gauge?: Gauge;
  readonly bell?: Box3;
  /** The exit's lock, if it has one; its key is a load of kind "key". */
  readonly lock?: Lock;
  /** A fireplace, if it has one; its match is a load of kind "match". */
  readonly fireplace?: Fireplace;
  /** The room's size, for the camera. */
  readonly size: { width: number; depth: number; height: number };
  dispose(): void;
}

export type RoomBuilder = (scene: Scene, seed: number) => Room;

/** Disposes everything a room made, in reverse order. */
export function disposeAll(parts: readonly { dispose(): void }[]): void {
  for (let i = parts.length - 1; i >= 0; i--) parts[i]!.dispose();
}
