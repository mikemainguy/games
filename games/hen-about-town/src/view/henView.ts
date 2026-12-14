import { type AssetContainer, type Scene, TransformNode } from "@babylonjs/core";
import { HEN_RADIUS } from "../sim/hen";
import { yawOf } from "../sim/rules";
import type { World } from "../sim/world";
import { type AnimalModel, type Clips, glbAnimal, primitiveBird } from "./animalModel";
import type { Looks } from "./looks";
import { FLAP_MS, clipRate, henMotion } from "./motion";
import { easeAngle, follow } from "./pose";

/** Mabel stands this tall (m). */
export const HEN_HEIGHT = 0.55;
/** The hen file's clips: hers (media/chicken/Chicken/SK_Chicken.blend), plus Flap and Glide, which scripts/hen.py adds. */
export const HEN_CLIPS: Clips = { idle: "Idle", walk: "Walk", run: "Run", air: "Glide", flap: "Flap", hit: "GetHit" };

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

  return {
    model,
    back,
    flapped() {
      sinceFlap = 0;
      model.replay("flap"); // each flap starts its beat from wings-up
    },
    update(world, ms, heading) {
      sinceFlap += ms;
      const { hen } = world;
      const p = hen.mesh.position;
      model.root.position.set(p.x, p.y - HEN_RADIUS, p.z);
      const speed = Math.hypot(hen.velocity.x, hen.velocity.z);
      const want = heading ?? (speed > 0.3 ? yawOf(hen.velocity) : yaw);
      yaw = easeAngle(yaw, want, follow(ms, 70));
      const turn = ms > 0 ? (yaw - lastYaw) / (ms / 1000) : 0;
      lastYaw = yaw;
      model.root.rotation.y = yaw;
      const motion = henMotion({ speed, grounded: hen.grounded, dazed: world.dazed > 0, turn, flapping: sinceFlap < FLAP_MS });
      model.drive(motion, ms, clipRate(motion, speed));
    },
    dispose() {
      model.dispose();
      back.dispose();
    },
  };
}
