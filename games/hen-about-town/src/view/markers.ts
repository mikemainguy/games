import { type InstancedMesh, MeshBuilder, type Scene, type StandardMaterial, TransformNode } from "@babylonjs/core";
import type { Chick } from "../sim/chicks";
import type { ItemSpec } from "../levels";
import { type Errands, ITEMS, available, goalOf, whereIs } from "../sim/errands";
import { LEVEL } from "../levels";
import { PLACES, type Vec3, distance2 } from "../sim/layout";
import { WANDER } from "../sim/wanderers";
import type { Looks } from "./looks";

/** Where she should head: where what she carries goes; else everything waiting for her (dropped, or out to fetch). */
export function errandTargets(e: Readonly<Errands>, items: readonly ItemSpec[] = ITEMS): Vec3[] {
  if (e.held !== undefined) return [goalOf(items[e.held]!)];
  return e.items.flatMap((s, i) => (available(e, i, items) ? [whereIs(s)] : []));
}

export interface Markers {
  /** Per frame: a tall soft beacon and a ring wherever she's headed, and small beacons over chicks still waiting. */
  update(errands: Readonly<Errands>, chicks: readonly Chick[], ms: number, looking?: Vec3): void;
  dispose(): void;
}

/** A neighbour who wanders (a level's `wander`), by their place: their beacon shows only near where the camera looks. */
const WANDERING = new Set(LEVEL.characters.filter((c) => c.wander !== undefined).map((c) => PLACES[c.id]));
export const shown = (at: Vec3, looking: Vec3 | undefined) => !looking || !WANDERING.has(at) || distance2(at, looking) < WANDER.beaconWithin;

/** Beacons: easy to find across an open town, even through the haze (they ignore the fog). */
export function createMarkers(scene: Scene, looks: Looks): Markers {
  const root = new TransformNode("markers", scene);
  const beam = (name: string, hex: string, height: number, diameter: number) => {
    const m = MeshBuilder.CreateCylinder(name, { diameter, height, tessellation: 16, cap: 0 }, scene);
    const material = looks.glow(name, hex) as StandardMaterial;
    material.alpha = 0.28;
    material.fogEnabled = false;
    material.backFaceCulling = false;
    m.material = material;
    m.parent = root;
    m.isPickable = false;
    return m;
  };
  const target = beam("errand beacon", "#ffd36b", 24, 0.7);
  const ring = MeshBuilder.CreateTorus("errand ring", { diameter: 2.4, thickness: 0.08, tessellation: 32 }, scene);
  ring.material = looks.glow("errand ring", "#ffe39a");
  ring.parent = root;
  target.isVisible = ring.isVisible = false; // drawn as copies, one per place she's headed
  const targets: { beam: InstancedMesh; ring: InstancedMesh }[] = [];
  const chickBeam = beam("chick beacon", "#fff3a0", 3, 0.35);
  chickBeam.isVisible = false;
  const chickBeams: InstancedMesh[] = [];
  let t = 0;
  return {
    update(errands, chicks, ms, looking) {
      t += ms / 1000;
      const places = errandTargets(errands).filter((at) => shown(at, looking));
      for (let i = 0; i < Math.max(places.length, targets.length); i++) {
        const m = (targets[i] ??= { beam: target.createInstance(`errand beacon ${i}`), ring: ring.createInstance(`errand ring ${i}`) });
        m.beam.parent = m.ring.parent = root;
        const at = places[i];
        m.beam.setEnabled(at !== undefined);
        m.ring.setEnabled(at !== undefined);
        if (!at) continue;
        m.beam.position.set(at.x, at.y + 14, at.z); // from above their heads, up into the sky
        m.ring.position.set(at.x, at.y + 0.05, at.z);
        m.ring.scaling.setAll(1 + Math.sin(t * 3) * 0.06);
      }
      chicks.forEach((c, i) => {
        const b = (chickBeams[i] ??= Object.assign(chickBeam.createInstance(`chick beacon ${i}`), { parent: root }));
        b.setEnabled(c.state === "lost" || c.state === "scattered");
        b.position.set(c.x, c.y + 1.5, c.z);
      });
    },
    dispose: () => root.dispose(),
  };
}
