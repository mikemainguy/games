import { type InstancedMesh, MeshBuilder, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import type { Looks } from "./looks";

/** A bump's puff: this many feathers, flying out and drifting down over about a second. */
export const FEATHERS = 14;
const LIFE_MS = 1300;

export interface Effects {
  /** A puff of feathers here. */
  puff(at: { x: number; y: number; z: number }): void;
  update(ms: number): void;
  dispose(): void;
}

/** Feathers are little cards, scattered by `random` (the view's own randomness: looks only, never the sim's). */
export function createEffects(scene: Scene, looks: Looks, random: () => number = Math.random): Effects {
  const root = new TransformNode("effects", scene);
  const card = MeshBuilder.CreatePlane("feather", { width: 0.05, height: 0.12 }, scene);
  card.material = looks.paint("feather", "#f1e7d6", 1);
  card.material.backFaceCulling = false;
  card.parent = root;
  card.isVisible = false;
  const live: { mesh: InstancedMesh; v: Vector3; spin: Vector3; age: number }[] = [];
  return {
    puff(at) {
      for (let i = 0; i < FEATHERS; i++) {
        const mesh = card.createInstance("feather");
        mesh.parent = root;
        mesh.position.set(at.x, at.y + 0.3, at.z);
        const a = random() * Math.PI * 2;
        const s = 0.8 + random() * 1.6;
        live.push({ mesh, v: new Vector3(Math.cos(a) * s, 1.5 + random() * 2, Math.sin(a) * s), spin: new Vector3(random() * 8, random() * 8, random() * 8), age: 0 });
      }
    },
    update(ms) {
      const dt = ms / 1000;
      for (let i = live.length - 1; i >= 0; i--) {
        const f = live[i]!;
        f.age += ms;
        f.v.y = Math.max(-0.6, f.v.y - 6 * dt); // feathers fall slowly
        f.v.x *= 1 - 2 * dt;
        f.v.z *= 1 - 2 * dt;
        f.mesh.position.addInPlace(f.v.scale(dt));
        f.mesh.rotation.addInPlace(f.spin.scale(dt));
        f.mesh.scaling.setAll(Math.max(0, 1 - f.age / LIFE_MS));
        if (f.age < LIFE_MS) continue;
        f.mesh.dispose();
        live.splice(i, 1);
      }
    },
    dispose: () => root.dispose(),
  };
}
