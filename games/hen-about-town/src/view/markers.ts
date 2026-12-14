import { type InstancedMesh, MeshBuilder, type Scene, type StandardMaterial, TransformNode } from "@babylonjs/core";
import type { Chick } from "../sim/chicks";
import { ERRANDS, type Errands } from "../sim/errands";
import { PLACES, type Vec3 } from "../sim/layout";
import type { Looks } from "./looks";

/** Where she should head now: what she dropped, else who her delivery is for. Nothing once they're all made. */
export function errandTarget(e: Readonly<Errands>): Vec3 | undefined {
  if (e.dropped) return e.dropped;
  const errand = ERRANDS[e.index];
  return errand ? PLACES[errand.to] : undefined;
}

export interface Markers {
  /** Per frame: a tall soft beacon over where she's headed, and small ones over chicks still waiting. */
  update(errands: Readonly<Errands>, chicks: readonly Chick[], ms: number): void;
  dispose(): void;
}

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
  const chickBeam = beam("chick beacon", "#fff3a0", 3, 0.35);
  chickBeam.isVisible = false;
  const chickBeams: InstancedMesh[] = [];
  let t = 0;
  return {
    update(errands, chicks, ms) {
      t += ms / 1000;
      const at = errandTarget(errands);
      target.setEnabled(at !== undefined);
      ring.setEnabled(at !== undefined);
      if (at) {
        target.position.set(at.x, at.y + 14, at.z); // from above their heads, up into the sky
        ring.position.set(at.x, at.y + 0.05, at.z);
        ring.scaling.setAll(1 + Math.sin(t * 3) * 0.06);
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
