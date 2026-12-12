import { GlowLayer, type Mesh, MeshBuilder, type Scene, type Vector3 } from "@babylonjs/core";
import { createRng } from "@g/core";
import type { Phase } from "../sim/world";
import { COLORS, type Looks } from "./looks";
import { smoothstep } from "./pose";

/** How long the sky takes to turn from day to dusk once the day ends. */
export const DUSK_MS = 5000;
export const LANTERN_COUNT = 48;
const FIRST_LANTERN_MS = 1200;
const LANTERN_EVERY_MS = 140;
const LANTERN_TOP = 22;

interface Lantern {
  mesh: Mesh;
  speed: number;
  sway: number;
  phase: number;
  baseX: number;
  baseZ: number;
}

export interface Ending {
  /** Milliseconds since the day ended: 0 while it lasts. */
  readonly ms: number;
  /** 0–1: how far the sky has turned to dusk. */
  readonly dusk: number;
  readonly lanterns: number;
  /** Per frame: once the day ends, the evening comes; if the whole troop are friends, lanterns rise around Punch. */
  update(phase: Phase, ms: number, punchAt: Vector3): void;
  /** Back to daytime, for a new day. */
  reset(): void;
}

/**
 * The memorial: paper lanterns float up from around Punch and his friends into
 * the dusk. The view's own seeded randomness, so every ending looks the same.
 */
export function createEnding(scene: Scene, looks: Looks, { glow = true }: { glow?: boolean } = {}): Ending {
  const template = MeshBuilder.CreateCylinder("lantern", { diameterTop: 0.26, diameterBottom: 0.2, height: 0.36, tessellation: 12 }, scene);
  template.material = looks.flat("lantern", COLORS.lantern, 0.85);
  template.isPickable = false;
  template.setEnabled(false);
  let glowLayer: GlowLayer | undefined;
  const lanterns: Lantern[] = [];
  let ms = 0;
  let rng = createRng(2026);

  const launch = (at: Vector3) => {
    const angle = rng.range(0, Math.PI * 2);
    const distance = rng.range(1.2, 8);
    const mesh = template.clone(`lantern-${lanterns.length}`)!;
    mesh.setEnabled(true);
    const baseX = at.x + Math.cos(angle) * distance;
    const baseZ = at.z + Math.sin(angle) * distance;
    mesh.position.set(baseX, Math.max(0.6, at.y), baseZ);
    lanterns.push({ mesh, speed: rng.range(0.45, 0.85), sway: rng.range(0.08, 0.2), phase: rng.range(0, Math.PI * 2), baseX, baseZ });
  };

  return {
    get ms() {
      return ms;
    },
    get dusk() {
      return smoothstep(0, DUSK_MS, ms);
    },
    get lanterns() {
      return lanterns.length;
    },
    update(phase, dt, punchAt) {
      if (phase !== "won" && phase !== "lost") return;
      ms += dt;
      if (phase !== "won") return;
      if (glow && !glowLayer) {
        glowLayer = new GlowLayer("lantern-glow", scene, { blurKernelSize: 32 });
        glowLayer.intensity = 0.55;
      }
      while (lanterns.length < LANTERN_COUNT && ms >= FIRST_LANTERN_MS + lanterns.length * LANTERN_EVERY_MS) launch(punchAt);
      const seconds = ms / 1000;
      for (const l of lanterns) {
        const p = l.mesh.position;
        p.y = Math.min(LANTERN_TOP, p.y + (dt / 1000) * l.speed);
        p.x = l.baseX + Math.sin(seconds * 0.8 + l.phase) * l.sway;
        p.z = l.baseZ + Math.cos(seconds * 0.6 + l.phase) * l.sway;
        l.mesh.rotation.y += dt * 0.0004;
        l.mesh.visibility = 1 - smoothstep(LANTERN_TOP - 6, LANTERN_TOP, p.y);
      }
    },
    reset() {
      for (const l of lanterns) l.mesh.dispose();
      lanterns.length = 0;
      ms = 0;
      rng = createRng(2026);
    },
  };
}
