import { MeshBuilder, type Scene, type TransformNode } from "@babylonjs/core";
import { COLOURS, paint } from "./palette";

/** The elf boxed up as a present, for when the clock runs out: a wrapped box with a ribbon each way, hidden at first. */
export function createParcel(scene: Scene, parent: TransformNode) {
  const parcel = MeshBuilder.CreateBox("wrapped elf", { width: 0.8, height: 1.1, depth: 0.8 }, scene);
  parcel.parent = parent;
  parcel.position.y = 0.2;
  parcel.material = paint(scene, "wrap 0", COLOURS.wraps[0]);
  for (const [w, d] of [[0.82, 0.14], [0.14, 0.82]] as const) {
    const ribbon = MeshBuilder.CreateBox("ribbon", { width: w, height: 1.12, depth: d }, scene);
    ribbon.parent = parcel;
    ribbon.material = paint(scene, "ribbon", COLOURS.brass);
  }
  parcel.setEnabled(false);
  return parcel;
}
