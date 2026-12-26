import { Color3, type Mesh, MeshBuilder, PointLight, type Scene, Vector3 } from "@babylonjs/core";
import type { Room } from "../../sim/room";
import type { Painter } from "../dress";
import { decorKit } from "./decor";
import type { PlaceProp } from "./props";

const GREY = new Color3(0.5, 0.5, 0.5);

export interface Lantern {
  readonly light: PointLight;
  dispose(): void;
}

/** A wall lantern and the warm point light it gives: props.glb's if it's loaded, else an iron bracket, a glowing glass box and a pyramid cap. */
export function createLantern(scene: Scene, paint: Painter, at: Vector3, made: Mesh[], place?: PlaceProp): Lantern {
  const light = new PointLight("lantern light", at.add(new Vector3(0, 0, -0.3)), scene);
  light.diffuse = new Color3(1, 0.7, 0.4);
  light.intensity = 6;
  light.range = 7;
  const prop = place?.("Lantern", at);
  if (prop) {
    return {
      light,
      dispose() {
        prop.dispose();
        light.dispose();
      },
    };
  }
  // Without props.glb: a lantern of boxes.
  const box = decorKit(scene, paint, made);
  box("lantern bracket", "iron", at.add(new Vector3(0, 0.36, 0.14)), new Vector3(0.05, 0.05, 0.3));
  box("lantern glass", "lamp glass", at, new Vector3(0.2, 0.28, 0.2));
  box("lantern base", "iron", at.add(new Vector3(0, -0.16, 0)), new Vector3(0.26, 0.04, 0.26));
  const cap = MeshBuilder.CreateCylinder("lantern cap", { diameterTop: 0, diameterBottom: 0.36, height: 0.16, tessellation: 4 }, scene);
  cap.position.copyFrom(at.add(new Vector3(0, 0.22, 0)));
  cap.rotation.y = Math.PI / 4;
  cap.material = paint("iron", GREY);
  cap.isPickable = false;
  made.push(cap);
  return { light, dispose: () => light.dispose() };
}

/**
 * The Chimney Lift's own dressing: the brick chimney breast the lift's beam hangs in, a window onto the snowy night
 * under the cuckoo clock, and a lantern either side of the chimney.
 */
export function dressLift(scene: Scene, room: Room, paint: Painter, made: Mesh[], place?: PlaceProp): Lantern[] {
  const box = decorKit(scene, paint, made);
  const { depth, height } = room.size;
  const back = depth / 2; // the back wall's inner face
  box("lift chimney", "brick", new Vector3(0.2, height / 2, back - 0.045), new Vector3(4.8, height, 0.03), 1);
  // The window, left of the chimney, under the clock.
  const at = new Vector3(-3.6, 3.0, back - 0.02);
  box("window night", "night", at, new Vector3(1.1, 1.4, 0.01));
  for (const x of [-0.6, 0, 0.6]) box("window frame", "wainscot", at.add(new Vector3(x, 0, -0.03)), new Vector3(x === 0 ? 0.05 : 0.1, 1.5, 0.05));
  for (const y of [-0.75, 0, 0.75]) box("window frame", "wainscot", at.add(new Vector3(0, y, -0.03)), new Vector3(1.3, y === 0 ? 0.05 : 0.1, 0.05));
  box("window sill", "wainscot", at.add(new Vector3(0, -0.82, -0.08)), new Vector3(1.45, 0.07, 0.18));
  box("sill snow", "snow", at.add(new Vector3(0, -0.77, -0.07)), new Vector3(1.3, 0.04, 0.14));
  return [new Vector3(-2.6, 4.3, back - 0.2), new Vector3(2.85, 5.3, back - 0.2)].map((p) => createLantern(scene, paint, p, made, place));
}
