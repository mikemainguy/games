import type { AssetContainer, Scene } from "@babylonjs/core";
import { type Character, type CharacterKind, LEVEL } from "../levels";
import { PLACES, type Vec3 } from "../sim/layout";
import type { Wanderer } from "../sim/wanderers";
import { type AnimalModel, type Clips, glbAnimal, primitiveBird } from "./animalModel";
import type { Looks } from "./looks";
import { easeAngle, follow } from "./pose";

/**
 * Each kind of neighbour: how tall, their clips (scripts/animals.py picks the goat's, fox's and raven's), which way
 * the file faces (radians, if it isn't +z), and the colours of the bird drawn in its place without the file.
 */
export const KINDS: Record<CharacterKind, { height: number; clips: Clips; facing?: number; cutout?: boolean; feathers: string; comb: string }> = {
  rooster: { height: 0.75, clips: { idle: "Idle", walk: "Walk" }, cutout: true, feathers: "#7a3a1c", comb: "#c8322a" },
  goose: { height: 0.85, clips: { idle: "Idle", walk: "WalkSlow" }, feathers: "#e9e6df", comb: "#e69a2e" },
  goat: { height: 1, clips: { idle: "Idle", walk: "Walk" }, feathers: "#d9d2c3", comb: "#6b5a45" },
  fox: { height: 0.55, clips: { idle: "Idle", walk: "Walk" }, feathers: "#c8642a", comb: "#f2ece0" },
  raven: { height: 0.4, clips: { idle: "Idle", walk: "Walk" }, feathers: "#1d1d24", comb: "#3a3a40" },
};
/** They turn to Mabel when she's this near. */
export const NOTICE = 8;

export interface Neighbours {
  /** Each of the day's characters (src/levels/), by id. */
  readonly models: Record<string, AnimalModel>;
  /**
   * Per frame: each stands where their place is (a wanderer's moves), walking the way they go, or idles, turning to
   * her when she's near.
   */
  update(henAt: Vec3, ms: number, wanderers?: readonly Readonly<Wanderer>[]): void;
  dispose(): void;
}

/** The day's neighbours, from their kind's file (one copy each) or, without it, drawn from shapes. */
export function createNeighbours(scene: Scene, looks: Looks, files: Partial<Record<CharacterKind, AssetContainer>>, cast: readonly Character[] = LEVEL.characters): Neighbours {
  const made = cast.map((c) => {
    const kind = KINDS[c.kind];
    const file = files[c.kind];
    const model = file ? glbAnimal(scene, file, c.id, kind) : primitiveBird(scene, looks, c.id, kind);
    const at = PLACES[c.id] ?? { x: c.at.x, y: 0, z: c.at.z };
    model.root.position.set(at.x, at.y, at.z);
    const rest = ((c.facing ?? 180) * Math.PI) / 180;
    return { id: c.id, model, at, rest, yaw: rest };
  });
  return {
    models: Object.fromEntries(made.map((m) => [m.id, m.model])),
    update(henAt, ms, wanderers = []) {
      for (const m of made) {
        const walker = wanderers.find((w) => w.id === m.id);
        m.model.root.position.set(m.at.x, m.at.y, m.at.z);
        const near = Math.hypot(henAt.x - m.at.x, henAt.z - m.at.z) < NOTICE;
        const want = walker?.moving ? walker.heading : near ? Math.atan2(henAt.x - m.at.x, henAt.z - m.at.z) : m.rest;
        m.yaw = easeAngle(m.yaw, want, follow(ms, 400));
        m.model.root.rotation.y = m.yaw;
        m.model.drive(walker?.moving ? "walk" : "idle", ms);
      }
    },
    dispose() {
      for (const m of made) m.model.dispose();
    },
  };
}
