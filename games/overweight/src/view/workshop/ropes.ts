import { Color3, type Mesh, MeshBuilder, type Scene } from "@babylonjs/core";
import type { Room } from "../../sim/room";
import { type Painter, ropePoints } from "../dress";

export interface Ropes {
  /** Moves every rope to where its ends are now. */
  update(): void;
  dispose(): void;
}

/** Ropes and rods as thin twine tubes, instead of 1-pixel lines, so they catch the light and cast shadows. */
export function createRopes(scene: Scene, room: Room, paint: Painter): Ropes {
  const material = paint("twine", new Color3(0.54, 0.42, 0.27));
  const tubes: Mesh[] = ropePoints(room).map((path, i) => {
    const tube = MeshBuilder.CreateTube(`rope ${i}`, { path, radius: 0.025, tessellation: 6, updatable: true }, scene);
    tube.material = material;
    tube.isPickable = false;
    return tube;
  });
  return {
    update() {
      ropePoints(room).forEach((path, i) => MeshBuilder.CreateTube("rope", { path, radius: 0.025, instance: tubes[i] }, scene));
    },
    dispose() {
      for (const t of tubes) t.dispose();
    },
  };
}
