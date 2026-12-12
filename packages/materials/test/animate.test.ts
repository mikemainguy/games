import { NullEngine, Scene, StandardMaterial } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { everyFrame } from "../src/animate";

describe("everyFrame", () => {
  it("passes accumulated seconds, and stops when stopped or when the material is disposed", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    (engine as unknown as { getDeltaTime: () => number }).getDeltaTime = () => 500;
    const a = new StandardMaterial("a", scene);
    const b = new StandardMaterial("b", scene);
    const seenA: number[] = [];
    const seenB: number[] = [];
    everyFrame(scene, a, (t) => seenA.push(t));
    const stopB = everyFrame(scene, b, (t) => seenB.push(t));
    scene.onBeforeRenderObservable.notifyObservers(scene);
    scene.onBeforeRenderObservable.notifyObservers(scene);
    stopB();
    a.dispose();
    scene.onBeforeRenderObservable.notifyObservers(scene);
    expect(seenA).toEqual([0.5, 1]);
    expect(seenB).toEqual([0.5, 1]);
    engine.dispose();
  });
});
