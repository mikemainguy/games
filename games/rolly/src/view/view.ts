import {
  ArcRotateCamera,
  Camera,
  Color3,
  DirectionalLight,
  HemisphericLight,
  type Scene,
  StandardMaterial,
  Vector3,
  VertexBuffer,
} from "@babylonjs/core";
import type { World } from "../sim/world";
import { ballColors } from "./ballLook";
import { terrainColors } from "./colors";
import { type InspectMode, nextInspectMode, normalColors } from "./inspect";
import { createSky } from "./sky";
import { coinSpin } from "./spin";
import { CAMERA_RADIUS } from "./zoom";

/** The fixed isometric angle: the camera looks north-east from the south-west. */
export const CAMERA_ALPHA = (-3 * Math.PI) / 4;
const CAMERA_BETA = 0.95;

export interface View {
  camera: ArcRotateCamera;
  /** Gives a freshly created world its looks. Call it after every restart. */
  dress(world: World): void;
  /** Fits the island to the screen: by width when the screen is taller than wide (a phone held upright). */
  fit(aspect: number): void;
  /** Moves the camera to this distance from the ball (zoom.ts decides the distance). */
  zoomTo(radius: number): void;
  /** Cycles the terrain's developer view (M): as played, wireframe, normals. Kept across restarts. */
  inspect(world: World): InspectMode;
  /** Per frame: spin the coins by `ms` of game time. Looks only; the sim never reads it. */
  animate(world: World, ms: number): void;
}

/** `shine` is the specular strength: 0 is matte. */
function material(scene: Scene, name: string, color: Color3, { glow = 0, shine = 0.15 } = {}): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = color;
  m.emissiveColor = color.scale(glow);
  m.specularColor = new Color3(shine, shine, shine);
  return m;
}

/** Camera, lights and materials: standard Babylon, kept out of the sim. The camera doesn't rotate, so controls stay put. */
export function createView(scene: Scene, { skySize }: { skySize?: number } = {}): View {
  scene.clearColor.set(0.36, 0.31, 0.54, 1); // the cloud sea's shade, for the instant before the skybox draws
  createSky(scene, skySize); // tests pass a tiny size to stay fast
  const camera = new ArcRotateCamera("camera", CAMERA_ALPHA, CAMERA_BETA, CAMERA_RADIUS, Vector3.Zero(), scene);
  camera.minZ = 0.05; // close enough to zoom right up to an edge
  new HemisphericLight("sky", new Vector3(0, 1, 0), scene).intensity = 0.6;
  new DirectionalLight("sun", new Vector3(0.4, -1, 0.7), scene).intensity = 0.7;

  // Matte: highlights on the rounded lips made the island look plastic. The colour comes from the vertices.
  const terrain = material(scene, "terrain", Color3.White(), { shine: 0 });
  const ball = material(scene, "ball", Color3.White(), { glow: 0.15 }); // the colour, with its patches, comes from the vertices
  const coin = material(scene, "coin", Color3.FromHexString("#ffd23f"), { glow: 0.45 });
  // The normals view: vertex colours as they are, unlit.
  const unlit = material(scene, "terrain-normals", Color3.White(), { shine: 0 });
  unlit.disableLighting = true;
  let mode: InspectMode = "off";
  const showTerrain = (world: World) => {
    const mesh = world.terrain;
    const colors =
      mode === "normals"
        ? normalColors(mesh.getVerticesData(VertexBuffer.NormalKind)!)
        : terrainColors(world.terrainTiers, mesh.getVerticesData(VertexBuffer.PositionKind)!, world.terrainWalls);
    mesh.setVerticesData(VertexBuffer.ColorKind, colors);
    terrain.wireframe = mode === "wireframe";
    mesh.material = mode === "normals" ? unlit : terrain;
  };

  return {
    camera,
    zoomTo(radius) {
      camera.radius = radius;
    },
    dress(world) {
      showTerrain(world);
      world.ball.setVerticesData(VertexBuffer.ColorKind, ballColors(world.ball.getVerticesData(VertexBuffer.PositionKind)!));
      world.ball.material = ball;
      for (const { mesh } of world.coins) mesh.material = coin;
      camera.lockedTarget = world.ball;
    },
    fit(aspect) {
      camera.fovMode = aspect < 1 ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    },
    inspect(world) {
      mode = nextInspectMode(mode);
      showTerrain(world);
      return mode;
    },
    animate(world, ms) {
      world.coins.forEach(({ mesh }, i) => (mesh.rotation.y += ms * coinSpin(i)));
    },
  };
}
