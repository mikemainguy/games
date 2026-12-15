import type { Mesh, PhysicsBody } from "@babylonjs/core";
import type { EventBus } from "@g/core";
import type { Chick } from "./chicks";
import type { Errands, Item } from "./errands";
import type { Feathers } from "./feathers";
import type { Stamina } from "./flight";
import type { Hen } from "./hen";
import type { Input } from "./input";
import type { Box, Vec3 } from "./layout";
import type { Signal } from "./signal";
import type { Vehicle } from "./traffic";
import type { Wanderer } from "./wanderers";
import type { ShapeOf } from "./vehicleBodies";

/** What world.ts makes: the day's state, read by the view, and its events. */
export type Phase = "playing" | "done";

export interface WorldEvents {
  flap: { tick: number };
  bump: { tick: number; at: Vec3; by: Vehicle };
  honk: { vehicle: Vehicle };
  delivered: { index: number };
  pickedUp: { index: number; item: Item };
  featherTaken: { tick: number };
  featherSpent: { tick: number };
  chickJoined: { chick: number };
  chickHome: { chick: number };
  /** A chick got out of her yard: lost again. */
  chickStrayed: { chick: number };
  chickBumped: { chick: number };
  done: { tick: number; bumps: number };
}

export interface WorldOptions {
  seed: number;
  /** Each vehicle's collision shell, from its file; without one, it collides as its box. */
  vehicleShape?: ShapeOf;
}

export interface World {
  readonly hen: Hen;
  /** The static boxes' meshes, in BOXES order, and the ground: the view dresses them. */
  readonly boxes: readonly { box: Box; mesh: Mesh }[];
  /** Each item's body, by index, if it has one now (itemBodies.ts: the megaphone, unless someone has it). */
  readonly itemBodies: readonly (PhysicsBody | undefined)[];
  /** The trees' trunks, in TREES order: hidden cylinders, each a static body. */
  readonly trunks: readonly Mesh[];
  readonly ground: Mesh;
  readonly vehicles: readonly Vehicle[];
  /** The vehicle she's standing on, as of the last tick: it carries her. */
  readonly riding: Vehicle | undefined;
  readonly chicks: readonly Chick[];
  /** Her yard's gate (gate.ts): a hidden panel, a dynamic body on its hinge. The view draws pickets over it. */
  readonly gate: Mesh;
  readonly errands: Readonly<Errands>;
  /** The day's feathers, and whether she holds one. */
  readonly feathers: Readonly<Feathers>;
  /** The neighbours who wander, and where they are (their places in PLACES move with them). */
  readonly wanderers: readonly Readonly<Wanderer>[];
  readonly stamina: Readonly<Stamina>;
  /** The crosswalk signal, as of the last tick. */
  readonly signal: Signal;
  /** Ticks of daze left after a bump: she can't walk or flap. */
  readonly dazed: number;
  readonly bumps: number;
  readonly phase: Phase;
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. */
  step(tick: number, input: Input): void;
  dispose(): void;
}

