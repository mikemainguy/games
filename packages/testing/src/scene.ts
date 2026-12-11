import { NullEngine, Scene } from "@babylonjs/core";
import { type FixedStepPhysics, type FixedStepPhysicsOptions, enablePhysics, initPhysics } from "@g/physics";

export type HeadlessSceneOptions = Partial<FixedStepPhysicsOptions>;

export interface HeadlessScene {
  engine: NullEngine;
  scene: Scene;
  physics: FixedStepPhysics;
  /** Disposes the scene and engine, freeing the physics world with them. */
  dispose(): void;
}

/** Default sim tick for tests: 60 ticks per second. */
export const TEST_STEP_MS = 1000 / 60;

/**
 * A Babylon scene with rapierphysicsplugin enabled, running on NullEngine:
 * no browser, canvas or GPU. Physics advances only via `physics.step()`.
 */
export async function createHeadlessScene(options: HeadlessSceneOptions = {}): Promise<HeadlessScene> {
  const rapier = await initPhysics();
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const physics = enablePhysics(scene, rapier, { ...options, stepMs: options.stepMs ?? TEST_STEP_MS });
  return {
    engine,
    scene,
    physics,
    dispose() {
      scene.dispose();
      engine.dispose();
    },
  };
}
