import { type ArcRotateCamera, type AssetContainer, Color3, DirectionalLight, HemisphericLight, type Scene, ShadowGenerator, TransformNode, Vector3 } from "@babylonjs/core";
import type { World } from "../sim/world";
import { type CameraRig, createCameraRig, createFollowCamera } from "./cameraRig";
import { createSightline } from "./cameraSight";
import { createGlance } from "./glance";
import { type ChickModels, createChickModels } from "./chickModels";
import { type Effects, createEffects } from "./effects";
import { type HenView, createHenView } from "./henView";
import { type ItemFiles, type Items, createItems } from "./items";
import { createPlumes } from "./plumes";
import { FEATHER_SPOTS, TREES } from "../sim/layout";
import { type Looks, createLooks } from "./looks";
import { type Markers, createMarkers } from "./markers";
import { type Neighbours, createNeighbours } from "./neighbours";
import { createNature } from "./nature";
import { type TreeFiles, createTrees } from "./trees";
import { createStreets } from "./streets";
import { type Town, dressTown } from "./town";
import type { BuildingFiles } from "./buildings";
import type { CharacterKind } from "../levels";
import type { VehicleFiles } from "./vehicleModels";
import { type Vehicles, createVehicles } from "./vehicles";

export interface Models {
  hen?: AssetContainer;
  /** One file per kind of neighbour: every rooster, goose, goat… in the day's cast is a copy. */
  animals?: Partial<Record<CharacterKind, AssetContainer>>;
  vehicles?: VehicleFiles;
  /** The western pack: one file per kind of building the day's level has. */
  buildings?: BuildingFiles;
  /** Items' own models (scripts/items.py): the megaphone. */
  items?: ItemFiles;
  /** EZ-Tree's trees (scripts/trees.mjs): one file per kind the day's level has. */
  trees?: TreeFiles;
}

export interface ViewOptions {
  canvas?: HTMLCanvasElement;
  models?: Models;
  /** Texture size for the materials and sky; tests pass a tiny one. */
  textureSize?: number;
  /** Soft sun shadows (default on): off in tests. */
  shadows?: boolean;
}

export interface View {
  readonly camera: ArcRotateCamera;
  /** What turns the camera about her: a drag, or a controller's right stick. */
  readonly rig: CameraRig;
  readonly looks: Looks;
  readonly hen: HenView;
  readonly neighbours: Neighbours;
  /** Dresses a new day's world: the town over its boxes, its traffic, its chicks. */
  dress(world: World): void;
  /** Per frame: everything follows the sim; `heading` is the keys' (steering.ts). */
  animate(world: World, ms: number, heading?: number): void;
  /** A hint: the camera glides over to `at` (followed as it moves), holds, and glides back (glance.ts). */
  glanceAt(at: Readonly<{ x: number; y: number; z: number }>): void;
  /** Gliding there, holding, or gliding back: the day waits meanwhile. */
  readonly glancing: boolean;
  /** A bump: feathers. */
  puff(at: { x: number; y: number; z: number }): void;
  dispose(): void;
}

/** Meshes that lie flat or glow: they never cast. */
export const FLAT = /^(ground|fields|Mill Road|Elm Lane|centre line|edge line|dash|stripe|stop line|errand .*|chick beacon.*|feather|.* water|.* walk)$/;
/** Morning sun from the south-west, behind her as she sets out: what faces the camera is lit, shadows fall away. */
const SUN = new Vector3(0.45, -0.8, -0.4).normalize();
/** The shadow map covers this far around her (m). */
const SHADOW_REACH = 28;

export function createView(scene: Scene, { canvas, models = {}, textureSize, shadows = true }: ViewOptions = {}): View {
  const looks = createLooks(scene, { textureSize });
  const sky = new HemisphericLight("sky-light", new Vector3(0, 1, 0), scene);
  sky.intensity = 0.35;
  scene.environmentIntensity = 0.45; // the sky's reflections: low, or they'd wash out the sun's shadows
  sky.groundColor = new Color3(0.4, 0.42, 0.34);
  const sun = new DirectionalLight("sun", SUN, scene);
  sun.intensity = 3.2;
  sun.diffuse = new Color3(1, 0.95, 0.85);
  sun.autoUpdateExtends = false;
  Object.assign(sun, { orthoLeft: -SHADOW_REACH, orthoRight: SHADOW_REACH, orthoTop: SHADOW_REACH, orthoBottom: -SHADOW_REACH, shadowMinZ: 1, shadowMaxZ: 120 });
  const shadow = shadows ? new ShadowGenerator(2048, sun) : undefined;
  if (shadow) {
    shadow.usePercentageCloserFiltering = true;
    shadow.bias = 0.002;
    shadow.normalBias = 0.02;
    // Every visible thing casts, instances included (pickets, trees, traffic), except the sky and what lies flat.
    shadow.getShadowMap()!.renderListPredicate = (m) => m.isVisible && m.isEnabled() && !m.infiniteDistance && !FLAT.test(m.name); // never the sky
  }

  const focus = new TransformNode("focus", scene);
  const camera = createFollowCamera(scene, focus);
  if (canvas) camera.attachControl(canvas, true);
  const rig = createCameraRig(camera, createSightline(scene, focus));
  const glance = createGlance();
  const nature = createNature(scene, looks);
  const trees = createTrees(scene, TREES, models.trees ?? {}, looks);
  const streets = createStreets(scene, looks);
  const hen = createHenView(scene, looks, models.hen);
  const neighbours = createNeighbours(scene, looks, models.animals ?? {});
  const items: Items = createItems(scene, looks, undefined, models.items);
  const plumes = createPlumes(scene, looks, FEATHER_SPOTS.length);
  const markers: Markers = createMarkers(scene, looks);
  const effects: Effects = createEffects(scene, looks);
  let [town, vehicles, chicks] = [undefined as Town | undefined, undefined as Vehicles | undefined, undefined as ChickModels | undefined];

  return {
    camera,
    rig,
    looks,
    hen,
    neighbours,
    dress(world) {
      town?.dispose();
      vehicles?.dispose();
      chicks?.dispose();
      town = dressTown(scene, world, looks, models.buildings);
      vehicles = createVehicles(scene, looks, models.vehicles);
      chicks = createChickModels(scene, looks, world.chicks.length);
    },
    animate(world, ms, heading) {
      hen.update(world, ms, heading);
      const at = hen.model.root.position;
      const look = glance.step(ms);
      const to = look.at ?? at;
      focus.position.set(at.x + (to.x - at.x) * look.weight, at.y + 0.45 + (to.y - at.y) * look.weight, at.z + (to.z - at.z) * look.weight);
      rig.frame(ms, heading ?? hen.model.root.rotation.y, look.weight);
      sun.position.copyFrom(at.subtract(SUN.scale(60)));
      streets.update(world.signal);
      vehicles!.update(world.vehicles);
      chicks!.update(world.chicks, ms);
      neighbours.update(at, ms, world.wanderers);
      items.update(world.errands, hen.beak, ms);
      plumes.update(world.feathers, hen.beak, ms);
      markers.update(world.errands, world.chicks, ms, focus.position);
      effects.update(ms);
    },
    puff: (at) => effects.puff(at),
    glanceAt: (at) => glance.start(at),
    get glancing() {
      return glance.active;
    },
    dispose() {
      for (const x of [town, vehicles, chicks, streets, nature, trees, hen, neighbours, items, plumes, markers, effects]) x?.dispose();
      shadow?.dispose();
    },
  };
}
