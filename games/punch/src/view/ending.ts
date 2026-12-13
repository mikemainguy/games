import { GlowLayer, type Scene, type Vector3 } from "@babylonjs/core";
import { createRng } from "@g/core";
import type { Phase } from "../sim/world";
import { type LanternInstance, createLanternKit } from "./lanternMesh";
import { smoothstep } from "./pose";

/** How long the sky takes to turn from day to dusk once the whole troop is with Punch. */
export const DUSK_MS = 5000;
export const LANTERN_COUNT = 48;
/** Punch's lantern rises alone for a moment before the others join it. */
const OTHERS_AFTER_MS = 2500;
const LANTERN_EVERY_MS = 140;
const LANTERN_TOP = 22;

/** How fast a flame flickers (radians a second, two beating waves), and how deep. */
const FLICKER = { fast: 17, slow: 5.3, depth: 0.16 };

/** Each lantern's flame: dancing on its own phase, and dimmer as it rises to vanish into the sky (0 there). */
export function lanternLight(seconds: number, phase: number, fade: number): number {
  const dance = 0.5 * Math.sin(seconds * FLICKER.fast + phase * 3) + 0.5 * Math.sin(seconds * FLICKER.slow + phase);
  return Math.max(0, (1 - FLICKER.depth + FLICKER.depth * dance) * (1 - fade));
}

interface Lantern {
  lantern: LanternInstance;
  hue: number;
  speed: number;
  sway: number;
  phase: number;
  baseX: number;
  baseZ: number;
}

export interface Ending {
  /** Milliseconds since the whole troop came to Punch: 0 until then. */
  readonly ms: number;
  /** Milliseconds since the player let Punch's lantern go: 0 until then. */
  readonly releasedMs: number;
  /** 0–1: how far the sky has turned to dusk. */
  readonly dusk: number;
  readonly lanterns: number;
  /**
   * Per frame: once the whole troop is with Punch, the evening comes. When the player lets his lantern
   * go, it rises first, from beside him, and the others follow from all around.
   */
  update(phase: Phase, ms: number, punchAt: Vector3): void;
  /** Back to the morning, for a new day. */
  reset(): void;
}

/**
 * The memorial: Punch's paper lantern floats up into the dusk, and then many more
 * from all around him and his friends. The view's own seeded randomness, so every ending looks the same.
 */
export function createEnding(scene: Scene, { glow = true }: { glow?: boolean } = {}): Ending {
  const kit = createLanternKit(scene); // washi paper sky lanterns, all instances of one (lanternMesh.ts, iss-msy8z76)
  let glowLayer: GlowLayer | undefined;
  const lanterns: Lantern[] = [];
  let ms = 0;
  let releasedMs = 0;
  let rng = createRng(2026);

  const launch = (at: Vector3) => {
    const first = lanterns.length === 0; // Punch's own lantern, right beside him
    const angle = rng.range(0, Math.PI * 2);
    const distance = first ? 0.5 : rng.range(1.2, 8);
    const lantern = kit.make(`lantern-${lanterns.length}`);
    const baseX = at.x + Math.cos(angle) * distance;
    const baseZ = at.z + Math.sin(angle) * distance;
    lantern.node.position.set(baseX, Math.max(0.6, at.y), baseZ);
    const hue = first ? 0.6 : rng.range(-1, 1); // Punch's burns a touch more golden
    lanterns.push({ lantern, hue, speed: first ? 0.6 : rng.range(0.45, 0.85), sway: rng.range(0.08, 0.2), phase: rng.range(0, Math.PI * 2), baseX, baseZ });
  };

  return {
    get ms() {
      return ms;
    },
    get dusk() {
      return smoothstep(0, DUSK_MS, ms);
    },
    get releasedMs() {
      return releasedMs;
    },
    get lanterns() {
      return lanterns.length;
    },
    update(phase, dt, punchAt) {
      if (phase !== "won" && phase !== "released") return;
      ms += dt;
      if (phase !== "released") return;
      releasedMs += dt;
      if (glow && !glowLayer) {
        glowLayer = new GlowLayer("lantern-glow", scene, { blurKernelSize: 32 });
        glowLayer.intensity = 0.7;
        kit.glowIn(glowLayer); // only the lanterns bloom, warm, not the hearts or the lamps
      }
      if (lanterns.length === 0) launch(punchAt);
      while (lanterns.length < LANTERN_COUNT && releasedMs >= OTHERS_AFTER_MS + lanterns.length * LANTERN_EVERY_MS) launch(punchAt);
      const seconds = ms / 1000;
      for (const l of lanterns) {
        const p = l.lantern.node.position;
        p.y = Math.min(LANTERN_TOP, p.y + (dt / 1000) * l.speed);
        p.x = l.baseX + Math.sin(seconds * 0.8 + l.phase) * l.sway;
        p.z = l.baseZ + Math.cos(seconds * 0.6 + l.phase) * l.sway;
        l.lantern.node.rotation.y += dt * 0.0004;
        l.lantern.light(lanternLight(seconds, l.phase, smoothstep(LANTERN_TOP - 6, LANTERN_TOP, p.y)), l.hue); // fades into the dark sky
      }
    },
    reset() {
      for (const l of lanterns) l.lantern.dispose();
      lanterns.length = 0;
      ms = 0;
      releasedMs = 0;
      rng = createRng(2026);
    },
  };
}
