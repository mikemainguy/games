import {
  ArcRotateCamera,
  Color3,
  DirectionalLight,
  HemisphericLight,
  type Mesh,
  MeshBuilder,
  type Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { SHAPE_NAMES, type ShapeName } from "../sim/bag";
import { VIEW_STEP } from "./controls";
import { PLATFORM_RADIUS } from "../sim/rules";
import type { World } from "../sim/world";

export const SHAPE_COLORS: Record<ShapeName, Color3> = {
  cube: new Color3(0.95, 0.45, 0.25),
  plank: new Color3(0.95, 0.78, 0.3),
  slab: new Color3(0.35, 0.7, 0.95),
  ell: new Color3(0.55, 0.85, 0.4),
  wedge: new Color3(0.8, 0.45, 0.9),
};

/** The camera starts looking along +z; controls.ts keeps the dropper moving in screen directions as it turns. */
export const CAMERA_ALPHA = -Math.PI / 2;
export const CAMERA_BETA = 1.05;
export const CAMERA_RADIUS = 16;
/** How far the camera's aim moves toward its goal each frame (at 60 fps), and how fast a view turn eases. */
const FOLLOW = 0.06;
const TURN_EASE = 0.15;

export interface View {
  camera: ArcRotateCamera;
  /** Turns the view a step around the tower (eased over the next frames). */
  turnView(direction: -1 | 1): void;
  /** Gives a freshly created world its looks. Call it after every restart. */
  dress(world: World): void;
  /** Colours new blocks, follows the tower and moves the drop guide. Call once per frame. */
  animate(world: World): void;
  /** World units per screen pixel at the platform, for dragging. */
  unitsPerPixel(screenHeight: number): number;
}

function material(scene: Scene, name: string, color: Color3, alpha = 1): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.specularColor = new Color3(0.08, 0.08, 0.08);
  m.alpha = alpha;
  return m;
}

/** Camera, lights, the pedestal, materials and the drop guide: standard Babylon, kept out of the sim. */
export function createView(scene: Scene, canvas?: HTMLCanvasElement): View {
  scene.clearColor.set(0.08, 0.1, 0.15, 1);
  const camera = new ArcRotateCamera("camera", CAMERA_ALPHA, CAMERA_BETA, CAMERA_RADIUS, new Vector3(0, 1, 0), scene);
  camera.minZ = 0.1;
  camera.lowerBetaLimit = 0.35;
  camera.upperBetaLimit = 1.45;
  // Right-drag orbits; the left button and touches drag the dropper. Keys and the wheel stay the game's.
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
  camera.inputs.removeByType("ArcRotateCameraMouseWheelInput");
  const orbit = camera.inputs.attached.pointers as unknown as { buttons: number[]; multiTouchPanAndZoom: boolean } | undefined;
  if (orbit) {
    orbit.buttons = [2];
    orbit.multiTouchPanAndZoom = false;
  }
  if (canvas) camera.attachControl(canvas, true);
  let goalAlpha: number | undefined;
  new HemisphericLight("sky", new Vector3(0.2, 1, -0.3), scene).intensity = 0.75;
  new DirectionalLight("sun", new Vector3(-0.4, -1, 0.6), scene).intensity = 0.55;

  const shapes = Object.fromEntries(SHAPE_NAMES.map((name) => [name, material(scene, name, SHAPE_COLORS[name])])) as Record<
    ShapeName,
    StandardMaterial
  >;
  const hanging = Object.fromEntries(
    SHAPE_NAMES.map((name) => [name, material(scene, `${name}-hanging`, SHAPE_COLORS[name], 0.75)]),
  ) as Record<ShapeName, StandardMaterial>;
  const platformLook = material(scene, "platform", new Color3(0.42, 0.46, 0.55));
  const stone = material(scene, "pedestal", new Color3(0.25, 0.28, 0.34));
  const guideLook = material(scene, "guide", new Color3(1, 1, 1), 0.35);
  guideLook.emissiveColor = new Color3(0.6, 0.6, 0.6);

  // Decoration only: the sim's pivot is a small sphere; this is the column it seems to stand on.
  const pedestal = MeshBuilder.CreateCylinder("pedestal", { diameterTop: 0.5, diameterBottom: 2.4, height: 10 }, scene);
  pedestal.position.y = -5.2;
  pedestal.material = stone;
  const guide: Mesh = MeshBuilder.CreateCylinder("guide", { diameter: 0.04, height: 1 }, scene);
  guide.material = guideLook;
  guide.isPickable = false;

  const aim = new Vector3(0, 1, 0);
  return {
    camera,
    turnView(direction) {
      goalAlpha = (goalAlpha ?? camera.alpha) + direction * VIEW_STEP;
    },
    dress(world) {
      world.platform.mesh.material = platformLook;
      world.platform.pivot.material = stone;
      aim.set(0, 1, 0);
      camera.target.copyFrom(aim);
      camera.radius = CAMERA_RADIUS;
      this.animate(world);
    },
    animate(world) {
      for (const block of world.blocks) block.mesh.material = shapes[block.shape];
      const held = world.hanging;
      if (held) held.mesh.material = hanging[held.shape];
      guide.isVisible = held !== undefined;
      if (held) {
        const bottom = 0;
        const top = held.mesh.position.y;
        guide.scaling.y = top - bottom;
        guide.position.set(held.mesh.position.x, (top + bottom) / 2, held.mesh.position.z);
      }
      const goal = Math.max(1, world.height * 0.75 + 0.5);
      aim.y += (goal - aim.y) * FOLLOW;
      camera.target.copyFrom(aim);
      camera.radius += (CAMERA_RADIUS + world.height * 0.9 - camera.radius) * FOLLOW;
      if (goalAlpha !== undefined) {
        camera.alpha += (goalAlpha - camera.alpha) * TURN_EASE;
        if (Math.abs(goalAlpha - camera.alpha) < 1e-3) [camera.alpha, goalAlpha] = [goalAlpha, undefined];
      }
    },
    unitsPerPixel(screenHeight) {
      const visible = 2 * camera.radius * Math.tan(camera.fov / 2);
      return Math.min(visible, PLATFORM_RADIUS * 4) / Math.max(1, screenHeight);
    },
  };
}
