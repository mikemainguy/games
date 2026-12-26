import { Color3, type Mesh, MeshBuilder, type Scene, Vector3 } from "@babylonjs/core";
import { WALL } from "../../sim/kit";
import type { Room } from "../../sim/room";
import type { Painter } from "../dress";
import { metreUvs } from "./uv";

const GREY = new Color3(0.5, 0.5, 0.5);
/** How high the wooden panelling runs up the walls (m), with a rail along its top. */
export const WAINSCOT = 1.0;

type Kinded = Mesh & { metadata: { kind?: string } | null };

/** Makes set-dressing boxes: no physics, never picked, each painted and listed to be disposed with the room. */
export function decorKit(scene: Scene, paint: Painter, made: Mesh[]) {
  return (name: string, material: string, centre: Vector3, size: Vector3, tile?: number) => {
    const m = MeshBuilder.CreateBox(name, { width: size.x, height: size.y, depth: size.z }, scene);
    m.position.copyFrom(centre);
    m.material = paint(material, GREY);
    m.isPickable = false;
    if (tile) metreUvs(m, tile);
    made.push(m);
    return m;
  };
}

/**
 * What every room gets in the workshop look: wood panelling and a rail along the lower walls; cream caps on the
 * walls' cut edges, so the room reads as a dollhouse with its front off; a felt cloth on the table in front of it;
 * and a brass knob on each door.
 */
export function dressWalls(scene: Scene, room: Room, paint: Painter, made: Mesh[]): void {
  const box = decorKit(scene, paint, made);
  const { width, depth, height } = room.size;
  const [hw, hd] = [width / 2, depth / 2];
  for (const mesh of [...scene.meshes] as Kinded[]) {
    const kind = mesh.metadata?.kind;
    if (kind === "door") {
      const { extendSize: e, center } = mesh.getBoundingInfo().boundingBox;
      // On the door itself, so it rises with a door that slides.
      box("door knob", "brass", new Vector3(center.x + e.x * 0.6, 0, -e.z - 0.04), new Vector3(0.1, 0.1, 0.08)).parent = mesh;
    }
    if (kind !== "wall") continue;
    const e = mesh.getBoundingInfo().boundingBox.extendSize;
    const p = mesh.position;
    const bottom = p.y - e.y;
    if (bottom >= WAINSCOT) continue; // a lintel, up out of reach
    const top = Math.min(p.y + e.y, WAINSCOT);
    const sideways = e.x < e.z; // a side wall: thin across x
    const inner = sideways ? p.x - Math.sign(p.x) * e.x : p.z - Math.sign(p.z) * e.z;
    const [w, d] = sideways ? [0.03, e.z * 2] : [e.x * 2, 0.03];
    const along = (off: number) => (sideways ? new Vector3(inner - Math.sign(p.x) * off, 0, p.z) : new Vector3(p.x, 0, inner - Math.sign(p.z) * off));
    box("wainscot", "wainscot", along(0.015).addInPlaceFromFloats(0, (bottom + top) / 2, 0), new Vector3(w, top - bottom, d), 1);
    if (top === WAINSCOT) box("dado rail", "wainscot", along(0.04).addInPlaceFromFloats(0, WAINSCOT, 0), new Vector3(sideways ? 0.08 : w, 0.07, sideways ? d : 0.08));
  }
  // The cut: cream caps on the side walls' front ends, and along the tops of every wall.
  for (const side of [-1, 1]) {
    box("cut edge", "cream", new Vector3(side * (hw + WALL / 2), height / 2, -hd - 0.012), new Vector3(WALL + 0.03, height + 0.03, 0.024));
    box("cut top", "cream", new Vector3(side * (hw + WALL / 2), height + 0.012, 0), new Vector3(WALL + 0.03, 0.024, depth + 0.03));
  }
  box("cut top", "cream", new Vector3(0, height + 0.012, hd + WALL / 2), new Vector3(width + 2 * WALL + 0.03, 0.024, WALL + 0.03));
  // The table the dollhouse stands on, in front of its open side.
  box("table cloth", "felt", new Vector3(0, 0.004, -hd - 1.6), new Vector3(width + 2 * WALL + 0.4, 0.008, 3.2));
}
