import { ArcRotateCamera, Camera, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { PUNCH_RADIUS } from "../sim/punch";
import { TROOP_RADIUS } from "../sim/troop";
import type { AnchorPose } from "../sim/anchor";
import type { MonkeyState, World } from "../sim/world";
import { type Daylight, createDaylight } from "./daylight";
import { type Ending, createEnding } from "./ending";
import { type Hearts, createHearts } from "./effects";
import { createDecor } from "./decor";
import { COLORS, type Looks, createLooks } from "./looks";
import { type MonkeyFactory, type MonkeyModel, createMonkeyModel } from "./monkeyModel";
import { ARM_POSES, poseEase } from "./plush";
import { follow, lerp, turnToward, walkBob, yawOf } from "./pose";
import { alphaBehind } from "./steering";

/** Where the camera starts each day: behind Punch, looking over the fence towards the mountain. */
export const CAMERA_BETA = 0.88;
export const CAMERA_RADIUS = 9;

export interface View {
  camera: ArcRotateCamera;
  looks: Looks;
  ending: Ending;
  hearts: Hearts;
  daylight: Daylight;
  /** Gives a freshly created world its looks. Call it after every restart. */
  dress(world: World): void;
  /** Per frame, `ms` of game time: moves the models onto the bodies and animates them, the camera and the evening. */
  animate(world: World, ms: number): void;
  /** Fits the view to the screen: by width when the screen is taller than wide. */
  fit(aspect: number): void;
  /** Turn-and-walk keys (`?controls=turn`): Punch faces `heading` and the camera swings behind him. Undefined: off. */
  steer(heading: number | undefined): void;
}

export interface ViewOptions {
  canvas?: HTMLCanvasElement;
  /** Tests pass a tiny texture size and no glow, to stay fast on CI. */
  textureSize?: number;
  glow?: boolean;
  /** Who makes the monkeys' models: the primitive macaque by default, or a GLB's (`?monkeys=glb`, iss-6pxe6hg). */
  monkeys?: MonkeyFactory;
}

interface Actor {
  model: MonkeyModel;
  state: MonkeyState;
  stride: number;
  radius: number;
  /** Trust last frame, to notice it passing halfway. */
  trust: number;
}

/** A shy monkey with no trust looks this far past Punch, sideways; at full trust it faces him (body language, not bars). */
export const SHY_GLANCE = 0.9;
/** Passing this much trust brings a single small heart: it's warming to him. */
export const WARMING = 0.5;
/** The sun eases towards the story's progress this slowly, so a new friend brings a gentle change of light. */
const SUN_EASE_MS = 3000;

/** Camera, lights, materials and the monkeys' models: standard Babylon, kept out of the sim. */
export function createView(scene: Scene, { canvas, textureSize, glow, monkeys = createMonkeyModel }: ViewOptions = {}): View {
  scene.clearColor.set(0.06, 0.06, 0.16, 1);
  const looks = createLooks(scene, { textureSize });
  const daylight = createDaylight(scene, looks);
  const ending = createEnding(scene, looks, { glow });
  const hearts = createHearts(scene, looks);
  createDecor(scene, looks);
  const focus = new TransformNode("camera-focus", scene);
  const camera = new ArcRotateCamera("camera", -Math.PI / 2, CAMERA_BETA, CAMERA_RADIUS, Vector3.Zero(), scene);
  camera.lockedTarget = focus;
  camera.minZ = 0.1;
  Object.assign(camera, { lowerRadiusLimit: 5, upperRadiusLimit: 22, lowerBetaLimit: 0.35, upperBetaLimit: 1.42, panningSensibility: 0 });
  camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput"); // the arrows walk Punch; they don't turn the camera
  if (canvas) camera.attachControl(canvas, true);
  let actors: Actor[] = [];
  let unsubscribe = () => {};
  let clock = 0;
  let sun = 0;
  let heading: number | undefined;

  /** `face`: where to look when standing still; `always` looks there even while moving (Punch, grooming). */
  const pose = (actor: Actor, ms: number, face: number | undefined, world: World, always = false) => {
    const { model, state, radius } = actor;
    model.root.position.copyFrom(state.mesh.position);
    const v = state.velocity;
    const speed = Math.hypot(v.x, v.z);
    const yaw = (always && face !== undefined) || speed <= 0.4 ? face : yawOf(v.x, v.z);
    if (yaw !== undefined) model.root.rotation.y = turnToward(model.root.rotation.y, yaw, (ms / 1000) * 9);
    const groomed = world.grooming !== undefined && world.troop[world.grooming]?.mesh === state.mesh;
    if (model.drive) {
      model.drive({ speed, grounded: state.grounded, grooming: model.baby && world.grooming !== undefined, groomed }, ms);
      return; // its clips move the body, head and arms
    }
    actor.stride += (speed * ms) / 1000 / radius;
    model.rig.position.y = state.grounded ? walkBob(actor.stride * 1.6, radius * 0.18) : 0;
    const airborne = !state.grounded && v.y > 0;
    model.head.rotation.z = groomed ? 0.3 : lerp(model.head.rotation.z, 0, follow(ms, 120));
    if (model.baby) return; // Punch keeps hugging his plush (his grooming hand is set in animate)
    model.armL.rotation.x = airborne ? -2.6 : model.rest.armL[0];
    model.armR.rotation.x = airborne ? -2.6 : model.rest.armR[0];
  };

  /** Punch's arms and plush follow how the sim says he holds it; `groom` swings his free hand. */
  const arms = { l: ARM_POSES.hug.armL[0], r: ARM_POSES.hug.armR[0] };
  const holdPlush = (model: MonkeyModel, anchor: AnchorPose, ms: number, groom: number) => {
    model.plush?.update(anchor, ms);
    const k = poseEase(ms);
    arms.l = lerp(arms.l, ARM_POSES[anchor].armL[0], k);
    arms.r = lerp(arms.r, ARM_POSES[anchor].armR[0], k);
    model.armL.rotation.x = arms.l;
    model.armR.rotation.x = arms.r + groom;
  };

  return {
    camera,
    looks,
    ending,
    hearts,
    daylight,
    dress(world) {
      unsubscribe();
      for (const a of actors) {
        a.model.dispose();
      }
      hearts.dispose();
      ending.reset();
      Object.assign(arms, { l: ARM_POSES.hug.armL[0], r: ARM_POSES.hug.armR[0] });
      const t = world.terrain;
      t.ground.material = looks.ground;
      for (const m of [...t.mountain, ...t.perches, ...t.slabs]) m.material = looks.rock;
      for (const m of t.walls) m.isVisible = false; // the decor's low fence stands in for the sim's tall wall
      const punch: Actor = {
        model: monkeys(scene, looks, { name: "punch", radius: PUNCH_RADIUS, fur: COLORS.babyFur, baby: true }),
        state: world.punch,
        stride: 0,
        radius: PUNCH_RADIUS,
        trust: 1,
      };
      const troop = world.troop.map((state, i) => ({
        model: monkeys(scene, looks, { name: `monkey-${i}`, radius: TROOP_RADIUS, fur: COLORS.adultFur[i % COLORS.adultFur.length]! }),
        state,
        stride: i,
        radius: TROOP_RADIUS,
        trust: 0,
      }));
      sun = world.progress;
      actors = [punch, ...troop];
      for (const a of actors) {
        a.state.mesh.isVisible = false;
        a.model.root.rotation.y = yawOf(-a.state.mesh.position.x, -a.state.mesh.position.z); // facing the middle
      }
      const start = world.punch.mesh.position;
      focus.position.copyFrom(start);
      camera.alpha = Math.atan2(start.z, start.x); // behind Punch, looking in towards the mountain
      camera.beta = CAMERA_BETA;
      camera.radius = CAMERA_RADIUS;
      unsubscribe = world.events.on("befriended", ({ monkey }) => hearts.burst(world.troop[monkey]!.mesh.position.add(new Vector3(0, 0.9, 0))));
    },
    animate(world, ms) {
      const [punch, ...troop] = actors;
      if (!punch) return;
      clock += ms;
      const at = world.punch.mesh.position;
      const groomed = world.grooming === undefined ? undefined : world.troop[world.grooming]!.mesh.position;
      pose(punch, ms, groomed ? yawOf(groomed.x - at.x, groomed.z - at.z) : heading, world, true);
      holdPlush(punch.model, world.anchor.pose, ms, groomed ? Math.sin(clock / 90) * 0.35 - 0.5 : 0);
      troop.forEach((actor, i) => {
        const p = actor.state.mesh.position;
        const near = Math.hypot(p.x - at.x, p.z - at.z);
        const m = world.troop[i]!;
        // Shy: a sideways glance that turns into a full look as trust grows. Friends just look at him.
        const glance = m.friend ? 0 : SHY_GLANCE * (1 - m.trust) * (i % 2 === 0 ? 1 : -1);
        pose(actor, ms, near < 6 ? yawOf(at.x - p.x, at.z - p.z) + glance : undefined, world);
        if (!m.friend && actor.trust < WARMING && m.trust >= WARMING) hearts.burst(p.add(new Vector3(0, 0.9, 0)), 1);
        actor.trust = m.trust;
      });
      hearts.update(ms);
      ending.update(world.phase, ms, at);
      sun = lerp(sun, world.progress, follow(ms, SUN_EASE_MS));
      daylight.update(sun, ending.dusk);
      const k = follow(ms, 140);
      const evening = world.phase === "won" || world.phase === "released";
      const lift = evening ? Math.min(1.4, ending.ms / 2500) : 0.3;
      focus.position.set(lerp(focus.position.x, at.x, k), lerp(focus.position.y, at.y + lift, k), lerp(focus.position.z, at.z, k));
      if (evening) {
        camera.alpha += ms * 0.00006;
        camera.beta = lerp(camera.beta, 1.22, follow(ms, 2500));
        camera.radius = lerp(camera.radius, 12, follow(ms, 2500));
      } else if (heading !== undefined) camera.alpha = turnToward(camera.alpha, alphaBehind(heading), (ms / 1000) * 4);
    },
    steer(h) {
      heading = h;
    },
    fit(aspect) {
      camera.fovMode = aspect < 1 ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    },
  };
}
