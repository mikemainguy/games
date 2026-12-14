import type { AssetContainer, Scene } from "@babylonjs/core";
import { PLACES, type Vec3 } from "../sim/layout";
import { type AnimalModel, type Clips, glbAnimal, primitiveBird } from "./animalModel";
import type { Looks } from "./looks";
import { easeAngle, follow } from "./pose";

/** Barnaby the rooster and Gertrude the goose: how tall, their clips, their stand-in colours. */
export const NEIGHBOURS = {
  barnaby: { height: 0.75, clips: { idle: "Idle", walk: "Walk" } as Clips, feathers: "#7a3a1c", facing: 0 },
  gertrude: { height: 0.85, clips: { idle: "Idle", walk: "WalkSlow" } as Clips, feathers: "#e9e6df", facing: 0 },
} as const;
export type Neighbour = keyof typeof NEIGHBOURS;
/** They turn to Mabel when she's this near. */
export const NOTICE = 8;

export interface Neighbours {
  readonly models: Record<Neighbour, AnimalModel>;
  /** Per frame: idle where they stand, turning to her when she's near. */
  update(henAt: Vec3, ms: number): void;
  dispose(): void;
}

export function createNeighbours(scene: Scene, looks: Looks, files: Partial<Record<Neighbour, AssetContainer>>): Neighbours {
  const models = {} as Record<Neighbour, AnimalModel>;
  const yaws = {} as Record<Neighbour, number>;
  for (const key of Object.keys(NEIGHBOURS) as Neighbour[]) {
    const n = NEIGHBOURS[key];
    const file = files[key];
    const model = file ? glbAnimal(scene, file, key, n) : primitiveBird(scene, looks, key, { height: n.height, feathers: n.feathers, comb: key === "gertrude" ? "#e69a2e" : "#c8322a" });
    const at = PLACES[key];
    model.root.position.set(at.x, at.y, at.z);
    yaws[key] = Math.PI; // facing the road, south
    models[key] = model;
  }
  return {
    models,
    update(henAt, ms) {
      for (const key of Object.keys(models) as Neighbour[]) {
        const at = PLACES[key];
        const near = Math.hypot(henAt.x - at.x, henAt.z - at.z) < NOTICE;
        const want = near ? Math.atan2(henAt.x - at.x, henAt.z - at.z) : Math.PI;
        yaws[key] = easeAngle(yaws[key], want, follow(ms, 400));
        models[key].root.rotation.y = yaws[key];
        models[key].drive("idle", ms);
      }
    },
    dispose() {
      for (const m of Object.values(models)) m.dispose();
    },
  };
}
