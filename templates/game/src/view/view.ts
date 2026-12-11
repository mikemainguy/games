import { ArcRotateCamera, Color3, HemisphericLight, type Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { World } from "../sim/world";

export interface View {
  camera: ArcRotateCamera;
  /** Gives a freshly created world its looks. Call it after every restart. */
  dress(world: World): void;
}

function material(scene: Scene, name: string, color: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  return m;
}

/** Camera, light and materials: standard Babylon, kept out of the sim. */
export function createView(scene: Scene, canvas?: HTMLCanvasElement): View {
  scene.clearColor.set(0.06, 0.07, 0.1, 1);
  const camera = new ArcRotateCamera("camera", -Math.PI / 2, 0.9, 18, Vector3.Zero(), scene);
  if (canvas) camera.attachControl(canvas, true);
  new HemisphericLight("light", new Vector3(0.3, 1, -0.4), scene);

  const looks = {
    ball: material(scene, "ball", new Color3(0.95, 0.35, 0.2)),
    pad: material(scene, "pad", new Color3(0.2, 0.85, 0.45)),
    platform: material(scene, "platform", new Color3(0.35, 0.4, 0.5)),
  };

  return {
    camera,
    dress(world) {
      world.ball.material = looks.ball;
      world.pad.material = looks.pad;
      world.platform.material = looks.platform;
      camera.lockedTarget = world.ball;
    },
  };
}
