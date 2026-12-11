import { ArcRotateCamera, Camera, Color3, DirectionalLight, HemisphericLight, type Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { World } from "../sim/world";

/** The fixed isometric angle: the camera looks north-east from the south-west. */
export const CAMERA_ALPHA = (-3 * Math.PI) / 4;
const CAMERA_BETA = 0.95;
const CAMERA_RADIUS = 22;

/** Tier colours, low to high: original colours, warm as you climb. */
const TIER_COLORS = ["#3d5a80", "#4f8a8b", "#7fb069", "#e6aa68", "#ca3c25"];

export interface View {
  camera: ArcRotateCamera;
  /** Gives a freshly created world its looks. Call it after every restart. */
  dress(world: World): void;
  /** Fits the island to the screen: by width when the screen is taller than wide (a phone held upright). */
  fit(aspect: number): void;
  /** Per frame: spin the coins by `ms` of game time. Looks only; the sim never reads it. */
  animate(world: World, ms: number): void;
}

function material(scene: Scene, name: string, color: Color3, glow = 0): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.emissiveColor = color.scale(glow);
  m.specularColor = new Color3(0.15, 0.15, 0.15);
  return m;
}

/** Camera, lights and materials: standard Babylon, kept out of the sim. The camera doesn't rotate, so controls stay put. */
export function createView(scene: Scene): View {
  scene.clearColor.set(0.06, 0.07, 0.1, 1);
  const camera = new ArcRotateCamera("camera", CAMERA_ALPHA, CAMERA_BETA, CAMERA_RADIUS, Vector3.Zero(), scene);
  new HemisphericLight("sky", new Vector3(0, 1, 0), scene).intensity = 0.6;
  new DirectionalLight("sun", new Vector3(0.4, -1, 0.7), scene).intensity = 0.7;

  const tiers = TIER_COLORS.map((hex, i) => material(scene, `tier-${i}`, Color3.FromHexString(hex)));
  const ball = material(scene, "ball", Color3.FromHexString("#f5f0e1"), 0.15);
  const coin = material(scene, "coin", Color3.FromHexString("#ffd23f"), 0.45);

  return {
    camera,
    dress(world) {
      for (const { cell, mesh } of world.blocks) mesh.material = tiers[Math.min(cell.height, tiers.length - 1)]!;
      world.ball.material = ball;
      for (const { mesh } of world.coins) mesh.material = coin;
      camera.lockedTarget = world.ball;
    },
    fit(aspect) {
      camera.fovMode = aspect < 1 ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    },
    animate(world, ms) {
      for (const { mesh } of world.coins) mesh.rotation.y += ms * 0.003;
    },
  };
}
