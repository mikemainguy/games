import { type PhysicsEngineV2, type Scene, Vector3 } from "@babylonjs/core";
import { RapierPlugin, type RapierPluginOptions } from "@rapierphysicsplugin/client";
import type { Rapier } from "./init";

export interface FixedStepPhysicsOptions extends RapierPluginOptions {
  /** Sim tick length in ms. Must match the @g/core fixed stepper that calls step(). */
  stepMs: number;
  /** Default (0, -9.81, 0). */
  gravity?: Vector3;
}

export interface FixedStepPhysics {
  /** The plugin, for its own APIs (damping, filters, queries...) as documented in its USAGE.md. */
  readonly plugin: RapierPlugin;
  readonly engine: PhysicsEngineV2;
  readonly stepMs: number;
  /**
   * Advances physics by exactly one sim tick. Call it once per tick from the
   * @g/core fixed stepper. scene.render() never steps physics.
   */
  step(): void;
}

/**
 * Enables rapierphysicsplugin on `scene` and hands stepping to the fixed sim
 * tick. Babylon would otherwise step physics once per rendered frame, so
 * physics speed would follow the frame rate. Bodies are then created with
 * standard Babylon APIs (PhysicsAggregate, PhysicsBody, PhysicsShape*).
 */
export function enablePhysics(scene: Scene, rapier: Rapier, options: FixedStepPhysicsOptions): FixedStepPhysics {
  const { stepMs, gravity = new Vector3(0, -9.81, 0), ...pluginOptions } = options;
  if (!(stepMs > 0) || !Number.isFinite(stepMs)) throw new RangeError(`stepMs must be a positive number, got ${stepMs}`);

  const plugin = new RapierPlugin(rapier, gravity, pluginOptions);
  scene.enablePhysics(gravity, plugin);
  const engine = scene.getPhysicsEngine() as PhysicsEngineV2; // v2: RapierPlugin is a V2 plugin
  engine.setTimeStep(stepMs / 1000);
  scene.physicsEnabled = false; // rendering must not step physics; step() does

  const stepSeconds = stepMs / 1000;
  return {
    plugin,
    engine,
    stepMs,
    step() {
      // Same sequence as Babylon's own per-frame physics step, run on our tick instead.
      scene.onBeforePhysicsObservable.notifyObservers(scene);
      plugin.executeStep(stepSeconds, engine.getBodies());
      scene.onAfterPhysicsObservable.notifyObservers(scene);
    },
  };
}
