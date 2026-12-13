import { type AssetContainer, type Light, type Material, type Scene, SpotLight, TransformNode } from "@babylonjs/core";
import type { World } from "../sim/world";

/** How bright the lamps get at full dusk: the GLB says where they are and their colour, the game says how bright (iss-0am8850). */
export const LAMP_INTENSITY = { spot: 60, point: 8 } as const;
/** How far each kind of lamp reaches, unless the GLB's extras say. */
const LAMP_RANGE = { spot: 14, point: 5 } as const;

export interface MountainModel {
  /** The sculpted lamp-lit rock, when this world is Monkey Mountain; it stands over the sim's plain pieces and hides them. */
  dress(world: World): void;
  /** Per frame: the lamps are off by day and come up with the dusk (0–1). */
  light(dusk: number): void;
}

/**
 * Monkey Mountain's look (`?enclosure=2`, dec-8jj0qe6), sculpted in Blender over the sim's blockout and
 * loaded once. Its axes already match the game's, so the view only turns it by the layout's `turn`. The
 * sim's pieces stay the truth for where monkeys stand; the GLB only draws them (iss-jzygpb2).
 */
export function createMountainModel(scene: Scene, container: AssetContainer): MountainModel {
  const root = new TransformNode("mountain-model", scene);
  container.addAllToScene();
  for (const node of container.rootNodes) node.parent = root;
  root.setEnabled(false);
  const lamps = container.lights.filter((l) => l.name.startsWith("lamp-"));
  const rock = container.meshes.filter((m) => m.getTotalVertices() > 0);
  for (const lamp of lamps) {
    const kind = lamp instanceof SpotLight ? "spot" : "point";
    const extras = (lamp.metadata as { gltf?: { extras?: { range?: number } } } | null)?.gltf?.extras;
    lamp.range = extras?.range ?? LAMP_RANGE[kind];
    lamp.includedOnlyMeshes = rock; // the lamps light the rock they're aimed at, not every material in the scene
    lamp.metadata = { ...(lamp.metadata as object), peak: LAMP_INTENSITY[kind] };
  }
  // The sun and sky, plus the lamps: more than Babylon's default four lights on the rock.
  for (const m of new Set(rock.map((r) => r.material).filter((m): m is Material => m !== null))) {
    (m as Material & { maxSimultaneousLights?: number }).maxSimultaneousLights = 2 + lamps.length;
  }
  const peak = (l: Light) => (l.metadata as { peak: number }).peak;
  return {
    dress(world) {
      const mountain = world.layout.slabs.length > 0;
      root.setEnabled(mountain);
      if (!mountain) return;
      root.rotation.y = -world.layout.turn; // the layout turns from +x towards +z; Babylon's yaw turns the other way
      world.layout.slabs.forEach((slab, i) => {
        if (slab.kind === "rock") world.terrain.slabs[i]!.isVisible = false;
      });
      for (const boulder of world.terrain.perches) boulder.isVisible = false;
    },
    light(dusk) {
      for (const lamp of lamps) {
        lamp.intensity = peak(lamp) * dusk;
        lamp.setEnabled(dusk > 0.01);
      }
    },
  };
}
