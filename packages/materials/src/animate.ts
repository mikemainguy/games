import type { Material, Scene } from "@babylonjs/core";

/**
 * Runs `fn(seconds)` before every render for as long as `material` lives.
 * Time is real elapsed time: this is view code, never sim code.
 * Returns a function that stops it early.
 */
export function everyFrame(scene: Scene, material: Material, fn: (seconds: number) => void): () => void {
  let seconds = 0;
  const observer = scene.onBeforeRenderObservable.add(() => {
    seconds += scene.getEngine().getDeltaTime() / 1000;
    fn(seconds);
  });
  const stop = (): void => {
    scene.onBeforeRenderObservable.remove(observer);
  };
  material.onDisposeObservable.addOnce(stop);
  return stop;
}
