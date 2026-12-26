import { ArcRotateCamera, type AssetContainer, DirectionalLight, HemisphericLight, type Scene, Vector3 } from "@babylonjs/core";
import type { World } from "../sim/world";
import { type Dressing, dressRoom } from "./dress";
import { type ElfLook, createElfLook } from "./elf";
import { glbElfLook } from "./glbElf";
import { dressWorkshop } from "./workshop/dressWorkshop";
import { lightWorkshop } from "./workshop/light";
import { createWorkshopLooks } from "./workshop/looks";
import { propPlacer } from "./workshop/props";

export interface View {
  readonly camera: ArcRotateCamera;
  readonly elf: ElfLook;
  /** Follows a world: dresses each room as it starts. Call it once per world. */
  watch(world: World): void;
  /** Once per rendered frame: the elf, ropes, the clock and the camera. */
  frame(world: World, seconds: number): void;
}

export interface ViewOptions {
  /** The elf's loaded GLB (elf.glb, ELF_MODEL.md): drawn rigged and animated. Without it, the primitive elf. */
  readonly elf?: AssetContainer;
  /**
   * `"workshop"`: the toy-workshop look (dec-9s71jy8, behind `?look=new`): textured materials, shaped loads, set
   * dressing, lamplight and shadows. Without it, flat colours.
   */
  readonly look?: "workshop";
  /** The workshop look's props (props.glb, PROPS_MODEL.md): the clock's case, the bell and lanterns. Without it, code-built stand-ins. */
  readonly props?: AssetContainer;
  /** The workshop look's biggest texture (px); tests pass a tiny one. */
  readonly textureSize?: number;
  /** The workshop look's shadows and post-processing; tests turn them off. Default on. */
  readonly shadows?: boolean;
  readonly post?: boolean;
}

/** A dollhouse view: the camera looks in through the room's open front, easing along after the elf. */
export function createView(scene: Scene, { elf: elfFile, look, props, textureSize, shadows, post }: ViewOptions = {}): View {
  const camera = new ArcRotateCamera("camera", -Math.PI / 2, 1.18, 14, new Vector3(0, 2, 0), scene);
  const workshop = look === "workshop" ? createWorkshopLooks(scene, { textureSize }) : undefined;
  const place = workshop && propPlacer(scene, props, workshop);
  if (workshop) lightWorkshop(scene, camera, { shadows, post });
  else {
    scene.clearColor.set(0.1, 0.08, 0.12, 1);
    const sky = new HemisphericLight("light", new Vector3(0.2, 1, -0.5), scene);
    sky.intensity = 0.75;
    const lamp = new DirectionalLight("lamp", new Vector3(0.3, -1, 0.6), scene);
    lamp.intensity = 0.55;
  }
  const elf = elfFile ? glbElfLook(scene, elfFile) : createElfLook(scene);
  let dressing: Dressing | undefined;
  let lastX = 0;
  let last: { x: number; z: number; seconds: number } | undefined;

  return {
    camera,
    elf,
    watch(world) {
      const dress = () => {
        dressing?.dispose();
        dressing = workshop ? dressWorkshop(scene, world.room, workshop, place || undefined) : dressRoom(scene, world.room);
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
      const dt = last ? seconds - last.seconds : 0;
      const speed = last && dt > 0 ? Math.hypot(at.x - last.x, at.z - last.z) / dt : 0;
      last = { x: at.x, z: at.z, seconds };
      elf.place(at, world.elf.facing, { moving, speed, holding: world.elf.holding !== undefined, grounded: world.elf.grounded }, seconds);
      elf.show(world.phase === "wrapped" ? "wrapped" : world.phase === "splashed" ? "gone" : "elf");
      dressing?.update(world.secondsLeft / world.room.seconds);
      // Ease the camera along with the elf, a third of the way, so the whole room stays in view.
      const want = at.x * 0.3;
      camera.target.x += (want - camera.target.x) * 0.05;
    },
  };
}
