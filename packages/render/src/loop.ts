import type { Scene } from "@babylonjs/core";
import type { AdvanceResult, FixedStepper } from "@g/core";

export interface GameLoopOptions {
  scene: Scene;
  /** The fixed stepper from @g/core. Its stepMs must match the physics step (enablePhysics). */
  stepper: FixedStepper;
  /** One sim tick: read input, update game rules, then physics.step(). */
  step: (tick: number) => void;
  /** Called every frame after stepping, before rendering. `alpha` is there for interpolation if a game needs it. */
  onFrame?: (result: AdvanceResult) => void;
}

export interface GameLoop {
  /** Runs one frame: the sim ticks owed for `elapsedMs` of real time, then one render. Tests call this directly. */
  frame(elapsedMs: number): AdvanceResult;
  /** Starts Babylon's render loop, feeding it the engine's real frame time, and resizes with the window. */
  start(): void;
  stop(): void;
  readonly running: boolean;
}

/**
 * The view-side game loop: real time → fixed sim ticks → render. This is the
 * only place real time enters the game; the sim only ever sees tick numbers.
 */
export function createGameLoop({ scene, stepper, step, onFrame }: GameLoopOptions): GameLoop {
  const engine = scene.getEngine();
  let running = false;

  const frame = (elapsedMs: number): AdvanceResult => {
    const result = stepper.advance(elapsedMs, step);
    onFrame?.(result);
    scene.render();
    return result;
  };
  const renderFrame = () => frame(engine.getDeltaTime());
  const resize = () => engine.resize();

  return {
    frame,
    start() {
      if (running) return;
      running = true;
      engine.runRenderLoop(renderFrame);
      if (typeof window !== "undefined") window.addEventListener("resize", resize);
    },
    stop() {
      if (!running) return;
      running = false;
      engine.stopRenderLoop(renderFrame);
      if (typeof window !== "undefined") window.removeEventListener("resize", resize);
    },
    get running() {
      return running;
    },
  };
}
