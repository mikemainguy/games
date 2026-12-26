import { type AbstractMesh, Color3, type Mesh, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { Room } from "../../sim/room";
import { type Dressing, type Painter, dressRoom } from "../dress";
import { decorKit, dressWalls } from "./decor";
import { type Lantern, dressLift } from "./liftDecor";
import type { PlaceProp, Prop } from "./props";
import { createRopes } from "./ropes";
import { shapeLoad } from "./shapes";
import { metreUvs } from "./uv";

/** Sim meshes whose texture should tile in metres, not stretch once across the box. */
const TERRAIN = new Set(["floor", "wall", "ledge", "step", "shelf", "vat", "deck", "door"]);

/** Sim parts drawn in another material than their kind's: the Wrapping Room's fireplace is brick. */
const BY_NAME: Record<string, string> = { "hearth cheek": "brick", "chimney breast": "brick" };

type Kinded = AbstractMesh & { metadata: { kind?: string } | null };

/**
 * Props from props.glb in place of dress.ts's boxes: the cuckoo clock's case behind its dial, and the dispatch bell.
 * Without the file, the clock gets a code-built roof, pendulum and weights.
 */
function dressProps(scene: Scene, paint: Painter, made: Mesh[], place: PlaceProp | undefined, placed: Prop[]): void {
  const swap = (mesh: string, prop: "Clock" | "Bell") => {
    const box = scene.getMeshByName(mesh);
    const it = box && place?.(prop, box.position);
    if (it) {
      box.isVisible = false;
      placed.push(it);
    }
    return box && !it ? box : undefined;
  };
  swap("bell", "Bell");
  const house = swap("clock house", "Clock");
  if (!house) return;
  const box = decorKit(scene, paint, made);
  const at = house.position;
  for (const side of [-1, 1]) {
    const roof = box("clock roof", "clock house", at.add(new Vector3(side * 0.32, 0.72, -0.02)), new Vector3(0.78, 0.07, 0.3));
    roof.rotation.z = -side * 0.62;
  }
  box("clock pendulum rod", "brass", at.add(new Vector3(0, -0.85, -0.02)), new Vector3(0.025, 0.5, 0.02));
  box("clock pendulum", "brass", at.add(new Vector3(0, -1.1, -0.03)), new Vector3(0.16, 0.16, 0.03));
  for (const x of [-0.25, 0.25]) {
    box("clock chain", "iron", at.add(new Vector3(x, -0.95 + Math.abs(x) * 0.4, -0.02)), new Vector3(0.015, 0.7, 0.015));
    box("clock weight", "brass", at.add(new Vector3(x, -1.32 + Math.abs(x) * 0.8, -0.02)), new Vector3(0.1, 0.24, 0.1));
  }
}

/**
 * The workshop look (dec-9s71jy8) over dress.ts's dressing: its materials, terrain textured in metres, loads
 * given their shapes, twine ropes, panelled walls cut like a dollhouse's, the clock as a chalet, and each room's own
 * set dressing (the Chimney Lift's so far).
 */
export function dressWorkshop(scene: Scene, room: Room, paint: Painter, place?: PlaceProp): Dressing {
  const base = dressRoom(scene, room, { paint, lines: false });
  for (const mesh of scene.meshes as Kinded[]) {
    if (TERRAIN.has(mesh.metadata?.kind ?? "")) metreUvs(mesh as Mesh);
    const material = BY_NAME[mesh.name];
    if (material) mesh.material = paint(material, Color3.Gray());
  }
  for (const load of room.loads) shapeLoad(scene, load.kind, load.look, paint);
  const ropes = createRopes(scene, room, paint);
  const made: Mesh[] = [];
  dressWalls(scene, room, paint, made);
  const placed: Prop[] = [];
  dressProps(scene, paint, made, place, placed);
  const lanterns: Lantern[] = room.id === "lift" ? dressLift(scene, room, paint, made, place) : [];
  // Everything takes the lamp's shadows (light.ts decides what casts them).
  for (const m of scene.meshes) m.receiveShadows = true;
  return {
    update(left) {
      base.update(left);
      ropes.update();
    },
    dispose() {
      base.dispose();
      ropes.dispose();
      for (const l of lanterns) l.dispose();
      for (const p of placed) p.dispose();
      for (const m of made) if (!m.isDisposed()) m.dispose(); // a door's knob may have gone with its door
    },
  };
}
