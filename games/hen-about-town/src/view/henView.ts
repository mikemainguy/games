import { type AssetContainer, Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { HEN_RADIUS } from "../sim/hen";
import { yawOf } from "../sim/rules";
import type { World } from "../sim/world";
import { type AnimalModel, type Clips, glbAnimal, primitiveBird } from "./animalModel";
import type { Looks } from "./looks";
import { clipRate, glideLift, henMotion, wingLift } from "./motion";
import { easeAngle, follow } from "./pose";

/** Mabel stands this tall (m). */
export const HEN_HEIGHT = 0.55;
/** The hen file's clips (media/chicken/Chicken/SK_Chicken.blend). */
export const HEN_CLIPS: Clips = { idle: "Idle", walk: "Walk", run: "Run", air: "Run", hit: "GetHit" };
/** Her wing bones, raised about their own axis to flap. */
export const WINGS = [
  { bone: "CHICKEN_-L-UpperArm", sign: 1 },
  { bone: "CHICKEN_-R-UpperArm", sign: -1 },
];
/** The bones' axis a flap turns about. */
export const WING_AXIS = new Vector3(0, 0, 1); // found by eye: about z, both wings rise

export interface HenView {
  readonly model: AnimalModel;
  /** Where what she carries rides: on her back. */
  readonly back: TransformNode;
  /** A flap just now: her wings beat. */
  flapped(): void;
  /** Per frame: follow her body, face the way she's going (or `heading`, the keys'), and play her clips. */
  update(world: World, ms: number, heading?: number): void;
  dispose(): void;
}

export function createHenView(scene: Scene, looks: Looks, file?: AssetContainer): HenView {
  const model = file ? glbAnimal(scene, file, "mabel", { height: HEN_HEIGHT, clips: HEN_CLIPS }) : primitiveBird(scene, looks, "mabel", { height: HEN_HEIGHT, feathers: "#a8582a" });
  const back = new TransformNode("mabel-back", scene);
  back.parent = model.root;
  back.position.set(0, HEN_HEIGHT * 0.66, -0.08);
  back.scaling.setAll(0.75); // small enough not to hide her head from behind
  let yaw = 0;
  let lastYaw = 0;
  let sinceFlap = Infinity;
  let gliding = 0;
  let holdMs = 0;
  // Wings beat on top of whatever clip is playing, after the clips each frame.
  const wings = WINGS.flatMap(({ bone, sign }) => {
    const node = model.bone(bone);
    return node ? [{ node, sign }] : [];
  });
  const lift = new Quaternion();
  const beating = scene.onAfterAnimationsObservable.add(() => {
    const amount = Math.max(wingLift(sinceFlap), gliding * glideLift(holdMs));
    if (amount <= 0) return;
    for (const { node, sign } of wings) {
      Quaternion.RotationAxisToRef(WING_AXIS, amount * sign, lift);
      node.rotationQuaternion = (node.rotationQuaternion ?? Quaternion.FromEulerVector(node.rotation)).multiply(lift);
    }
  });

  return {
    model,
    back,
    flapped: () => (sinceFlap = 0),
    update(world, ms, heading) {
      sinceFlap += ms;
      holdMs += ms;
      const { hen } = world;
      const p = hen.mesh.position;
      model.root.position.set(p.x, p.y - HEN_RADIUS, p.z);
      const speed = Math.hypot(hen.velocity.x, hen.velocity.z);
      const want = heading ?? (speed > 0.3 ? yawOf(hen.velocity) : yaw);
      yaw = easeAngle(yaw, want, follow(ms, 70));
      const turn = ms > 0 ? (yaw - lastYaw) / (ms / 1000) : 0;
      lastYaw = yaw;
      model.root.rotation.y = yaw;
      gliding += ((!hen.grounded && hen.velocity.y < -0.5 ? 1 : 0) - gliding) * follow(ms, 120);
      const motion = henMotion({ speed, grounded: hen.grounded, dazed: world.dazed > 0, turn });
      model.drive(motion, ms, clipRate(motion, speed));
    },
    dispose() {
      beating.remove();
      model.dispose();
      back.dispose();
    },
  };
}
