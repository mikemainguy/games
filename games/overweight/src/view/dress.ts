import { type AbstractMesh, Color3, type LinesMesh, type Material, type Mesh, MeshBuilder, type Scene, Vector3 } from "@babylonjs/core";
import type { LoadKind } from "../sim/loads";
import type { Room } from "../sim/room";
import { weightText } from "../sim/units";
import { canDrawText, stencil } from "./label";
import { COLOURS, paint } from "./palette";

type Kinded = AbstractMesh & { metadata: { kind?: string } | null };

const SOLID: Record<string, [string, Color3]> = {
  floor: ["floor", COLOURS.floor],
  wall: ["wall", COLOURS.wall],
  ledge: ["ledge", COLOURS.ledge],
  step: ["ledge", COLOURS.ledge],
  shelf: ["ledge", COLOURS.ledge],
  vat: ["cocoa", COLOURS.cocoa],
  tray: ["wicker", COLOURS.wicker],
  beam: ["brass", COLOURS.brass],
  door: ["door", COLOURS.door],
  deck: ["ledge", COLOURS.ledge],
  sack: ["sack", COLOURS.sack],
  crate: ["crate", COLOURS.crate],
  stick: ["wood", COLOURS.ledge],
  match: ["match", COLOURS.hat],
  snowball: ["snow", COLOURS.white],
  key: ["brass", COLOURS.brass],
};

/** Makes (or finds) a part's material by name: flat paint, or a look's own (workshop/looks.ts). */
export type Painter = (name: string, colour: Color3, alpha?: number) => Material;

export const flatPainter =
  (scene: Scene): Painter =>
  (name, colour, alpha) =>
    paint(scene, name, colour, alpha);

/** Gives every sim mesh in the scene its material by its `kind`, and hides the glass front. */
export function paintAll(scene: Scene, paint: Painter = flatPainter(scene)): void {
  let presents = 0;
  for (const mesh of scene.meshes as Kinded[]) {
    const kind = mesh.metadata?.kind;
    if (!kind) continue;
    if (kind === "glass") mesh.isVisible = false;
    else if (kind === "ice") mesh.material = paint("ice", COLOURS.ice, 0.75);
    else if (kind === "present") mesh.material = paint(`wrap ${presents % 5}`, COLOURS.wraps[presents++ % 5]!);
    else if (SOLID[kind]) mesh.material = paint(...SOLID[kind]);
  }
}

export interface Dressing {
  /** Moves what follows the sim: ropes, rods and the clock's hand. `left` is the clock's fraction left (0–1). */
  update(left: number): void;
  dispose(): void;
}

const flat = (p: { x: number; y: number; z: number }) => new Vector3(p.x, p.y, p.z);

/** The loads that are boxes, and so wear their weight. Sticks, the match and the key are too thin to, and a snowball is round. */
export const BOXES: ReadonlySet<LoadKind> = new Set(["crate", "present", "ice", "sack"]);

export interface DressOptions {
  /** Materials by name; flat paint by default. */
  paint?: Painter;
  /** Draw ropes and rods as thin lines. A look that draws its own (workshop/ropes.ts) turns this off. Default true. */
  lines?: boolean;
}

/** Where the ropes run: from beam ends to trays, and the rods from beams to doors and decks. */
export const ropePoints = (room: Room): Vector3[][] => [
  ...room.beams.flatMap((beam) => beam.trays.flatMap((tray, side) => (tray ? [[flat(beam.end(side as 0 | 1)), tray.mesh.position.clone()]] : []))),
  ...room.sliders.map((s) => s.rod().map(flat)),
];

/** The things the sim doesn't draw: snow, the cocoa, ropes and rods, the cuckoo clock, the exit sign, the scale's needle and the bell. */
export function dressRoom(scene: Scene, room: Room, { paint = flatPainter(scene), lines: drawLines = true }: DressOptions = {}): Dressing {
  paintAll(scene, paint);
  const made: (Mesh | LinesMesh)[] = [];
  // Every box wears its weight in pounds, so which to pick is a choice you can see; the ice block's counts down as it melts.
  const labels = canDrawText() ? room.loads.filter((l) => BOXES.has(l.kind)).map((load) => ({ load, label: stencil(scene, load.look, weightText(load.mass)) })) : [];
  const box = (name: string, colour: Color3, at: Vector3, w: number, h: number, d: number, material = name) => {
    const m = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    m.position.copyFrom(at);
    m.material = paint(material, colour);
    m.isPickable = false;
    made.push(m);
    return m;
  };
  for (const r of room.snow) box("snow", COLOURS.white, new Vector3((r.x0 + r.x1) / 2, 0.01, (r.z0 + r.z1) / 2), r.x1 - r.x0, 0.03, r.z1 - r.z0);
  if (room.splash) {
    const s = room.splash;
    box("cocoa", COLOURS.cocoa, new Vector3((s.x0 + s.x1) / 2, s.y1 - 0.4, (s.z0 + s.z1) / 2), s.x1 - s.x0, 0.1, s.z1 - s.z0, "cocoa surface");
  }
  const { width, depth, height } = room.size;
  const e = room.exit;
  if (e.x1 > e.x0 && e.x0 < 50) box("exit sign", COLOURS.green, new Vector3((e.x0 + e.x1) / 2, e.y0 + 2.6, Math.min(e.z0, depth / 2) - 0.2), 0.9, 0.3, 0.06);

  // The cuckoo clock, high on the back wall.
  const clockAt = new Vector3(-width / 2 + 1.4, height - 1.1, depth / 2 - 0.1);
  box("clock house", COLOURS.ledge, clockAt, 1.1, 1.2, 0.2, "ledge");
  const face = MeshBuilder.CreateDisc("clock face", { radius: 0.38, tessellation: 24 }, scene);
  face.position.set(clockAt.x, clockAt.y - 0.05, clockAt.z - 0.12);
  face.material = paint("clock face", COLOURS.white);
  made.push(face);
  const hand = box("clock hand", COLOURS.dark, new Vector3(clockAt.x, clockAt.y - 0.05, clockAt.z - 0.14), 0.04, 0.34, 0.01);
  hand.setPivotPoint(new Vector3(0, -0.15, 0));
  const late = paint("clock late", COLOURS.hat);
  const onTime = paint("clock face", COLOURS.white);

  // The fire in the hearth, once it's lit.
  const flames: Mesh[] = [];
  if (room.fireplace) {
    const h = room.fireplace.hearth;
    const [cx, cz] = [(h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2];
    flames.push(box("flame", COLOURS.flame, new Vector3(cx, 0.3, cz), 0.6, 0.5, 0.7), box("flame core", COLOURS.brass, new Vector3(cx + 0.05, 0.25, cz), 0.35, 0.3, 0.4));
    for (const f of flames) f.setEnabled(false);
  }

  // The scale's needle and green band, and the dispatch bell.
  if (room.gauge) {
    const needle = MeshBuilder.CreateBox("needle", { width: 0.05, height: 1.1, depth: 0.03 }, scene);
    needle.parent = room.gauge.beam.mesh;
    needle.position.set(0, 0.55, -0.12);
    needle.material = paint("needle", COLOURS.dark);
    made.push(needle);
    const p = room.gauge.beam.mesh.position;
    box("green band", COLOURS.green, new Vector3(p.x, p.y + 1.1, p.z - 0.08), 2 * 1.1 * room.gauge.band + 0.05, 0.12, 0.02);
  }
  if (room.bell) {
    const b = room.bell;
    const bell = MeshBuilder.CreateCylinder("bell", { diameterTop: 0.15, diameterBottom: 0.5, height: 0.45, tessellation: 16 }, scene);
    bell.position.set((b.x0 + b.x1) / 2, 1.7, (b.z0 + b.z1) / 2);
    bell.material = paint("brass", COLOURS.brass);
    made.push(bell);
  }

  // Ropes from beam ends to trays, and rods from beams to doors and decks.
  const lines = (drawLines ? ropePoints(room) : []).map((points, i) => {
    const l = MeshBuilder.CreateLines(`rope ${i}`, { points, updatable: true }, scene);
    l.color = new Color3(0.25, 0.2, 0.15);
    made.push(l);
    return l;
  });

  return {
    update(left) {
      if (lines.length) ropePoints(room).forEach((points, i) => MeshBuilder.CreateLines("rope", { points, instance: lines[i] }, scene));
      hand.rotation.z = -(1 - left) * Math.PI * 2;
      for (const f of flames) f.setEnabled(room.fireplace!.lit);
      face.material = left < 0.2 ? late : onTime;
      for (const { load, label } of labels) if (!load.gone) label.set(weightText(load.mass));
    },
    dispose() {
      for (const m of made) m.dispose();
      for (const { label } of labels) label.dispose();
    },
  };
}
