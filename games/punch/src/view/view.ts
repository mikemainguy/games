import { ArcRotateCamera, type AssetContainer, Camera, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { PUNCH_RADIUS } from "../sim/punch";
import { TROOP_RADIUS } from "../sim/troop";
import type { MonkeyState, World } from "../sim/world";
import { type Daylight, createDaylight } from "./daylight";
import { type Ending, createEnding } from "./ending";
import { type Hearts, createHearts } from "./effects";
import { createDecor } from "./decor";
import { COLORS, type Looks, createLooks } from "./looks";
import { type MonkeyFactory, type MonkeyModel, createMonkeyModel } from "./monkeyModel";
import { FAREWELL, createOfferings } from "./offerings";
import { type Plush, createHolding, createPlush } from "./plush";
import { follow, gripOf, lerp, turnRate, turnToward, walkBob, yawOf } from "./pose";
import { turnBend } from "./clips";
import { alphaBehind } from "./steering";
import { type CameraRig, createCameraRig, createFollowCamera } from "./cameraRig";

export { CAMERA_BETA, CAMERA_RADIUS } from "./cameraRig";

export interface View {
  camera: ArcRotateCamera;
  /** Whose the camera's angles are: the player's, nudged for a moment (`cameraRig.ts`). */
  rig: CameraRig;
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
  /** Punch faces `heading` (turn keys, or the story acting him out); with `behind`, the camera swings round behind him. Undefined: off. */
  steer(heading: number | undefined, behind?: boolean): void;
}

export interface ViewOptions {
  canvas?: HTMLCanvasElement;
  /** Tests pass a tiny texture size and no glow, to stay fast on CI. */
  textureSize?: number;
  glow?: boolean;
  /** Who makes the monkeys' models: the primitive macaque by default, or a GLB's when the file is here (iss-6pxe6hg). */
  monkeys?: MonkeyFactory;
  /** Oran-Mama's model (the asset plush.glb, from R2), drawn over her ragdoll; soft shapes without it. */
  plush?: AssetContainer;
  /** Whether the flowers and fruit are there all day (free play, after the story); else from Chapter V. */
  offeringsAlways?: () => boolean;
}

interface Actor {
  model: MonkeyModel;
  state: MonkeyState;
  stride: number;
  radius: number;
  /** Trust last frame, to notice it passing halfway. */
  trust: number;
  turn: number; // how fast its model is turning (rad/s, + right), smoothed
}

/** A shy monkey with no trust looks this far past Punch, sideways; at full trust it faces him (body language, not bars). */
export const SHY_GLANCE = 0.9;
/** Passing this much trust brings a single small heart: it's warming to him. */
export const WARMING = 0.5;
/** The sun eases towards the story's progress this slowly, so a new friend brings a gentle change of light. */
const SUN_EASE_MS = 3000;

/** Camera, lights, materials and the monkeys' models: standard Babylon, kept out of the sim. */
export function createView(scene: Scene, { canvas, textureSize, glow, monkeys = createMonkeyModel, plush: plushModel, offeringsAlways }: ViewOptions = {}): View {
  scene.clearColor.set(0.06, 0.06, 0.16, 1);
  const looks = createLooks(scene, { textureSize });
  const daylight = createDaylight(scene, looks);
  const ending = createEnding(scene, { glow });
  const hearts = createHearts(scene, looks);
  const decor = createDecor(scene, looks);
  const offerings = createOfferings(scene, looks); // flowers and fruit left along the wall (iss-s15rs7e)
  const focus = new TransformNode("camera-focus", scene);
  const camera = createFollowCamera(scene, focus, canvas);
  const rig = createCameraRig(camera);
  let actors: Actor[] = [];
  let unsubscribe = () => {};
  let clock = 0;
  let sun = 0;
  let heading: number | undefined;
  let trailing = true;

  /** `face`: where to look when standing still; `always` looks there even while moving (Punch, grooming). */
  const pose = (actor: Actor, ms: number, face: number | undefined, world: World, always = false) => {
    const { model, state, radius } = actor;
    model.root.position.copyFrom(state.mesh.position);
    const v = state.velocity;
    const speed = Math.hypot(v.x, v.z);
    const yaw = (always && face !== undefined) || speed <= 0.4 ? face : yawOf(v.x, v.z);
    const was = model.root.rotation.y;
    actor.turn = turnRate(actor.turn, was, yaw === undefined ? was : (model.root.rotation.y = turnToward(was, yaw, (ms / 1000) * 9)), ms);
    const groomed = world.grooming !== undefined && world.troop[world.grooming]?.mesh === state.mesh;
    if (model.drive) {
      model.drive({ speed, grounded: state.grounded, grooming: model.baby && world.grooming !== undefined, groomed, turn: actor.turn }, ms);
      return; // its clips move the body, head and arms
    }
    model.head.rotation.y = lerp(model.head.rotation.y, turnBend(actor.turn, speed) * 0.8, follow(ms, 120)); // the head leads into a turn
    actor.stride += ((speed + Math.min(Math.abs(actor.turn), 2.6) * radius * 0.5) * ms) / 1000 / radius; // and it steps round
    model.rig.position.y = state.grounded ? walkBob(actor.stride * 1.6, radius * 0.18) : 0;
    const airborne = !state.grounded && v.y > 0;
    model.head.rotation.z = groomed ? 0.3 : lerp(model.head.rotation.z, 0, follow(ms, 120));
    if (model.baby) return; // Punch keeps hugging his plush (his grooming hand is set in animate)
    model.armL.rotation.x = airborne ? -2.6 : model.rest.armL[0];
    model.armR.rotation.x = airborne ? -2.6 : model.rest.armR[0];
  };

  const holding = createHolding();
  let plush: Plush | undefined;

  return {
    camera,
    rig,
    looks,
    ending,
    hearts,
    daylight,
    dress(world) {
      unsubscribe();
      for (const a of actors) a.model.dispose();
      hearts.dispose();
      ending.reset();
      offerings.reset();
      holding.reset();
      plush?.dispose();
      plush = createPlush(scene, looks, world.plush, plushModel);
      const t = world.terrain;
      t.ground.material = looks.ground;
      for (const m of [...t.mountain, ...t.perches, ...t.slabs]) m.material = looks.rock;
      for (const m of t.walls) m.isVisible = false; // the decor's low fence stands in for the sim's tall wall
      const actor = (model: MonkeyModel, state: MonkeyState, i: number, radius: number, trust: number): Actor => ({ model, state, stride: i, radius, trust, turn: 0 });
      const punch = actor(monkeys(scene, looks, { name: "punch", radius: PUNCH_RADIUS, fur: COLORS.babyFur, baby: true }), world.punch, 0, PUNCH_RADIUS, 1);
      const troop = world.troop.map((state, i) => {
        const model = monkeys(scene, looks, { name: `monkey-${i}`, radius: TROOP_RADIUS, fur: COLORS.adultFur[i % COLORS.adultFur.length]! });
        return actor(model, state, i, TROOP_RADIUS, 0);
      });
      sun = world.progress;
      actors = [punch, ...troop];
      for (const a of actors) {
        a.state.mesh.isVisible = false;
        a.model.root.rotation.y = yawOf(-a.state.mesh.position.x, -a.state.mesh.position.z); // facing the middle
      }
      const start = world.punch.mesh.position;
      focus.position.copyFrom(start);
      rig.reset(Math.atan2(start.z, start.x)); // behind Punch, looking in towards the mountain, at the player's angles
      unsubscribe = world.events.on("befriended", ({ monkey }) => hearts.burst(world.troop[monkey]!.mesh.position.add(new Vector3(0, 0.9, 0))));
    },
    animate(world, ms) {
      const [punch, ...troop] = actors;
      if (!punch) return;
      clock += ms;
      const at = world.punch.mesh.position;
      const groomed = world.grooming === undefined ? undefined : world.troop[world.grooming]!.mesh.position;
      pose(punch, ms, groomed ? yawOf(groomed.x - at.x, groomed.z - at.z) : heading, world, true);
      holding.update(punch.model, world.anchor, ms, groomed ? Math.sin(clock / 90) * 0.35 - 0.5 : 0);
      world.grip(punch.model.hand && gripOf(punch.model.hand, at, punch.model.root.rotation.y)); // the plush hangs from his clips' hand
      plush?.update(world.anchor.waiting, clock);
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
      offerings.update(offeringsAlways?.() || world.chapter >= FAREWELL, decor.position.y > 0, ms, camera.position); // in the pit, the decor stands at its top
      sun = lerp(sun, world.progress, follow(ms, SUN_EASE_MS));
      daylight.update(sun, ending.dusk);
      const k = follow(ms, 140);
      const evening = world.phase === "won" || world.phase === "released";
      const lift = evening ? Math.min(1.4, ending.ms / 2500) : 0.3;
      focus.position.set(lerp(focus.position.x, at.x, k), lerp(focus.position.y, at.y + lift, k), lerp(focus.position.z, at.z, k));
      if (evening) {
        rig.release(); // the ending's slow orbit isn't the player's
        camera.alpha += ms * 0.00006;
        camera.beta = lerp(camera.beta, 1.22, follow(ms, 2500));
        camera.radius = lerp(camera.radius, 12, follow(ms, 2500));
      } else rig.frame(ms, heading === undefined || !trailing ? undefined : alphaBehind(heading));
    },
    steer(h, behind = true) {
      heading = h;
      trailing = behind;
    },
    fit(aspect) {
      camera.fovMode = aspect < 1 ? Camera.FOVMODE_HORIZONTAL_FIXED : Camera.FOVMODE_VERTICAL_FIXED;
    },
  };
}
