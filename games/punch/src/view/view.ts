import { ArcRotateCamera, Camera, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { PUNCH_RADIUS } from "../sim/punch";
import { TROOP_RADIUS } from "../sim/troop";
import type { MonkeyState, World } from "../sim/world";
import { dayFraction } from "../sim/rules";
import { type Daylight, createDaylight } from "./daylight";
import { type Ending, createEnding } from "./ending";
import { type Hearts, type TrustBar, createHearts, createTrustBar } from "./effects";
import { createDecor } from "./decor";
import { COLORS, type Looks, createLooks } from "./looks";
import { type MonkeyModel, createMonkeyModel } from "./monkeyModel";
import { follow, lerp, turnToward, walkBob, yawOf } from "./pose";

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
}

export interface ViewOptions {
  canvas?: HTMLCanvasElement;
  /** Tests pass a tiny texture size and no glow, to stay fast on CI. */
  textureSize?: number;
  glow?: boolean;
}

interface Actor {
  model: MonkeyModel;
  state: MonkeyState;
  stride: number;
  radius: number;
  bar?: TrustBar;
}

/** Camera, lights, materials and the monkeys' models: standard Babylon, kept out of the sim. */
export function createView(scene: Scene, { canvas, textureSize, glow }: ViewOptions = {}): View {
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

  const pose = (actor: Actor, ms: number, face: number | undefined, world: World) => {
    const { model, state, radius } = actor;
    model.root.position.copyFrom(state.mesh.position);
    const v = state.velocity;
    const speed = Math.hypot(v.x, v.z);
    const yaw = speed > 0.4 ? yawOf(v.x, v.z) : face;
    if (yaw !== undefined) model.root.rotation.y = turnToward(model.root.rotation.y, yaw, (ms / 1000) * 9);
    actor.stride += (speed * ms) / 1000 / radius;
    model.rig.position.y = state.grounded ? walkBob(actor.stride * 1.6, radius * 0.18) : 0;
    const airborne = !state.grounded && v.y > 0;
    const groomed = world.grooming !== undefined && world.troop[world.grooming]?.mesh === state.mesh;
    model.head.rotation.z = groomed ? 0.3 : lerp(model.head.rotation.z, 0, follow(ms, 120));
    if (model.baby) return; // Punch keeps hugging his plush (his grooming hand is set in animate)
    model.armL.rotation.x = airborne ? -2.6 : model.rest.armL[0];
    model.armR.rotation.x = airborne ? -2.6 : model.rest.armR[0];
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
        a.bar?.node.dispose();
      }
      hearts.dispose();
      ending.reset();
      const t = world.terrain;
      t.ground.material = looks.ground;
      for (const m of [...t.mountain, ...t.perches]) m.material = looks.rock;
      for (const m of t.walls) m.isVisible = false; // the decor's low fence stands in for the sim's tall wall
      const punch: Actor = {
        model: createMonkeyModel(scene, looks, { name: "punch", radius: PUNCH_RADIUS, fur: COLORS.babyFur, baby: true }),
        state: world.punch,
        stride: 0,
        radius: PUNCH_RADIUS,
      };
      const troop = world.troop.map((state, i) => ({
        model: createMonkeyModel(scene, looks, { name: `monkey-${i}`, radius: TROOP_RADIUS, fur: COLORS.adultFur[i % COLORS.adultFur.length]! }),
        state,
        stride: i,
        radius: TROOP_RADIUS,
        bar: createTrustBar(scene, looks, `monkey-${i}`),
      }));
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
      pose(punch, ms, groomed && yawOf(groomed.x - at.x, groomed.z - at.z), world);
      punch.model.armR.rotation.x = punch.model.rest.armR[0] + (groomed ? Math.sin(clock / 90) * 0.35 - 0.5 : 0);
      troop.forEach((actor, i) => {
        const p = actor.state.mesh.position;
        const near = Math.hypot(p.x - at.x, p.z - at.z);
        pose(actor, ms, near < 6 ? yawOf(at.x - p.x, at.z - p.z) : undefined, world);
        const m = world.troop[i]!;
        actor.bar?.node.position.set(p.x, p.y + TROOP_RADIUS * 2.6, p.z);
        actor.bar?.set(m.trust, !m.friend && world.phase === "playing" && (m.trust > 0 || near < 4));
      });
      hearts.update(ms);
      ending.update(world.phase, ms, at);
      daylight.update(dayFraction(world.played, world.dayTicks), ending.dusk);
      const k = follow(ms, 140);
      const lift = world.phase === "won" ? Math.min(1.4, ending.ms / 2500) : 0.3;
      focus.position.set(lerp(focus.position.x, at.x, k), lerp(focus.position.y, at.y + lift, k), lerp(focus.position.z, at.z, k));
      if (world.phase === "won") {
        camera.alpha += ms * 0.00006;
        camera.beta = lerp(camera.beta, 1.22, follow(ms, 2500));
        camera.radius = lerp(camera.radius, 12, follow(ms, 2500));
      }
    },
    fit(aspect) {
      camera.fovMode = aspect < 1 ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    },
  };
}
