import { ArcRotateCamera, DirectionalLight, HemisphericLight, type Scene, Vector3 } from "@babylonjs/core";
import type { World } from "../sim/world";
import { type Dressing, dressRoom } from "./dress";
import { type ElfLook, createElfLook } from "./elf";

export interface View {
  readonly camera: ArcRotateCamera;
  readonly elf: ElfLook;
  /** Follows a world: dresses each room as it starts. Call it once per world. */
  watch(world: World): void;
  /** Once per rendered frame: the elf, ropes, the clock and the camera. */
  frame(world: World, seconds: number): void;
}

/** A dollhouse view: the camera looks in through the room's open front, easing along after the elf. */
export function createView(scene: Scene): View {
  scene.clearColor.set(0.1, 0.08, 0.12, 1);
  const camera = new ArcRotateCamera("camera", -Math.PI / 2, 1.18, 14, new Vector3(0, 2, 0), scene);
  const sky = new HemisphericLight("light", new Vector3(0.2, 1, -0.5), scene);
  sky.intensity = 0.75;
  const lamp = new DirectionalLight("lamp", new Vector3(0.3, -1, 0.6), scene);
  lamp.intensity = 0.55;
  const elf = createElfLook(scene);
  let dressing: Dressing | undefined;
  let lastX = 0;

  return {
    camera,
    elf,
    watch(world) {
      const dress = () => {
        dressing?.dispose();
        dressing = dressRoom(scene, world.room);
        const { width, height } = world.room.size;
        camera.radius = width * 1.15 + 2;
        camera.target.set(0, height * 0.38, 0);
      };
      world.events.on("roomStarted", dress);
      dress();
    },
    frame(world, seconds) {
      const at = world.elf.mesh.position;
      const moving = Math.abs(at.x - lastX) > 0.002;
      lastX = at.x;
      elf.place(at, world.elf.facing, moving, seconds);
      elf.show(world.phase === "wrapped" ? "wrapped" : world.phase === "splashed" ? "gone" : "elf");
      dressing?.update(world.secondsLeft / world.room.seconds);
      // Ease the camera along with the elf, a third of the way, so the whole room stays in view.
      const want = at.x * 0.3;
      camera.target.x += (want - camera.target.x) * 0.05;
    },
  };
}
