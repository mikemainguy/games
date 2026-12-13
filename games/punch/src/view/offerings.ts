import { Mesh, MeshBuilder, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { createRng } from "@g/core";
import { CHAPTERS } from "../sim/chapters";
import { FENCE_HEIGHT } from "./decor";
import type { Looks } from "./looks";
import { CUTAWAY, PIT_DEPTH, WALL_FACE } from "./mountainModel";
import { smoothstep } from "./pose";

/**
 * The flowers and fruit people left for Punch (iss-s15rs7e, dec-k9ey8j7): in small clusters along the
 * top of the enclosure wall, by the railing. Built in code, one mesh per kind, every piece an instance.
 */
export type OfferingKind = "mikan" | "persimmon" | "apple" | "chrysanthemum" | "chrysanthemumGold" | "lily" | "bouquet";

export interface Offering {
  kind: OfferingKind;
  /** In its cluster: along the wall (x), up (y), out towards the railing (z), m. */
  at: [number, number, number];
  /** Turned about the vertical, and tipped over (a bouquet lies on its side). */
  turn: number;
}

export interface Cluster {
  /** Where round the wall, radians from +x towards +z. */
  angle: number;
  items: Offering[];
}

export const CLUSTERS = 16;
/** Chapter V, Farewell: when they come. */
export const FAREWELL = CHAPTERS.indexOf("farewell");
/** The wall's top, from the middle: the low v1 wall's, and Monkey Mountain's concrete cap, in front of its railing. */
export const LEDGE_RADIUS = 13.3;
/** How high its top is: the v1 wall, or Monkey Mountain's pit wall cap (its GLB's, 0.15 m over the pit's depth). */
export const LEDGE_TOP = { ground: FENCE_HEIGHT, pit: PIT_DEPTH + 0.15 };
/** Drawn a little larger than life, so they read from the camera, about 9 m away. */
export const OFFERING_SCALE = 1.35;
/** They come with Chapter V; this long to appear, growing from nothing. */
export const APPEAR_MS = 1500;

const FRUIT: OfferingKind[] = ["mikan", "mikan", "persimmon", "apple"];
const FLOWER: OfferingKind[] = ["chrysanthemum", "chrysanthemumGold", "lily"];

/** The clusters, the same every visit: each a bouquet laid down, with fruit and a loose flower or two. */
export function offeringLayout(seed = 1211): Cluster[] {
  const rng = createRng(seed);
  const piece = (kind: OfferingKind, along: number, out: number): Offering => ({ kind, at: [rng.range(-along, along), 0, rng.range(-out, out)], turn: rng.range(0, Math.PI * 2) });
  return Array.from({ length: CLUSTERS }, (_, i) => {
    const angle = (i / CLUSTERS) * Math.PI * 2 + rng.range(-0.12, 0.12);
    const items: Offering[] = [{ ...piece("bouquet", 0.1, 0.03), turn: rng.range(-0.4, 0.4) }]; // laid along the wall
    const fruit = 2 + Math.floor(rng.next() * 3);
    for (let f = 0; f < fruit; f++) items.push(piece(rng.pick(FRUIT), 0.38, 0.1));
    const flowers = Math.floor(rng.next() * 3);
    for (let f = 0; f < flowers; f++) items.push(piece(rng.pick(FLOWER), 0.35, 0.08));
    return { angle, items };
  });
}

/** One kind's meshes: its parts, each with its own colour, built at the origin with the piece resting on it. */
function kinds(scene: Scene, looks: Looks): Record<OfferingKind, Mesh[]> {
  const sphere = (name: string, d: number, scale: [number, number, number], y: number, hex: string) => {
    const m = MeshBuilder.CreateSphere(name, { diameter: d, segments: 8 }, scene);
    m.scaling.set(...scale);
    m.position.y = y;
    m.bakeCurrentTransformIntoVertices();
    m.material = looks.flat(name, hex);
    return m;
  };
  const fruit = (name: string, d: number, squash: number, hex: string, top: Mesh) => [sphere(name, d, [1, squash, 1], (d * squash) / 2, hex), top];
  const leaf = (name: string, y: number) => {
    const m = sphere(name, 0.05, [0.45, 0.12, 1], y, "#3f7a2e");
    m.position.z = 0.02;
    m.bakeCurrentTransformIntoVertices();
    return m;
  };
  const calyx = MeshBuilder.CreateCylinder("persimmon-calyx", { diameter: 0.05, height: 0.012, tessellation: 4 }, scene);
  calyx.position.y = 0.064;
  calyx.bakeCurrentTransformIntoVertices();
  calyx.material = looks.flat("persimmon-calyx", "#3b4a22");
  /** A flower head, face up: a ring of petals round a centre. */
  const head = (name: string, petals: number, long: number, wide: number, lift: number, hex: string, heart: string) => {
    const parts: Mesh[] = [];
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * Math.PI * 2;
      const petal = MeshBuilder.CreateSphere(`${name}-p${p}`, { diameter: 1, segments: 4 }, scene);
      petal.scaling.set(wide, wide * 0.4, long);
      petal.rotation.set(-lift, a, 0);
      petal.position.set(Math.sin(a) * long * 0.45, 0.02 + Math.sin(lift) * long * 0.4, Math.cos(a) * long * 0.45);
      parts.push(petal);
    }
    for (const part of parts) part.bakeCurrentTransformIntoVertices();
    const merged = Mesh.MergeMeshes(parts, true, true)!;
    merged.name = name;
    merged.material = looks.flat(name, hex);
    return [merged, sphere(`${name}-heart`, 0.028, [1, 0.6, 1], 0.025, heart)];
  };
  const wrap = MeshBuilder.CreateCylinder("bouquet-wrap", { diameterTop: 0.17, diameterBottom: 0.03, height: 0.34, tessellation: 10 }, scene);
  wrap.rotation.z = -Math.PI / 2; // lying along the wall, its open end to +x
  wrap.position.y = 0.05;
  wrap.bakeCurrentTransformIntoVertices();
  wrap.material = looks.flat("bouquet-wrap", "#e9dfcc");
  // Two blooms out of the wrap's open end, facing out: a pink one and a gold one.
  const blooms = [...head("bouquet-pink", 10, 0.055, 0.028, 0.5, "#e8577a", "#f2c230"), ...head("bouquet-gold", 12, 0.05, 0.024, 0.4, "#f2c230", "#c98a18")];
  for (const [i, m] of blooms.entries()) {
    const second = i >= 2;
    m.rotation.z = -Math.PI / 2.4;
    m.position.set(0.19, 0.08 + (second ? -0.02 : 0.02), second ? -0.04 : 0.03);
    m.bakeCurrentTransformIntoVertices();
  }
  return {
    mikan: fruit("mikan", 0.075, 0.82, "#f28c1c", leaf("mikan-leaf", 0.064)),
    persimmon: fruit("persimmon", 0.085, 0.72, "#e0561b", calyx),
    apple: fruit("apple", 0.08, 0.9, "#b8232a", leaf("apple-leaf", 0.074)),
    chrysanthemum: head("chrysanthemum", 14, 0.05, 0.022, 0.25, "#f4f1e6", "#d9a520"),
    chrysanthemumGold: head("chrysanthemum-gold", 14, 0.05, 0.022, 0.25, "#f2c230", "#c98a18"),
    lily: head("lily", 6, 0.08, 0.035, 0.7, "#fbf8f2", "#c9d36a"),
    bouquet: [wrap, ...blooms],
  };
}

export interface Offerings {
  readonly root: TransformNode;
  /** How far they've appeared (0–1). */
  readonly shown: number;
  /**
   * Per frame: whether they're there (from Chapter V, or always in free play), and whether they stand on the
   * pit wall's cap. There, with the camera outside the wall, the wall between lifts away, and so do they.
   */
  update(show: boolean, pit: boolean, ms: number, camera?: { x: number; z: number }): void;
  reset(): void;
  dispose(): void;
}

export function createOfferings(scene: Scene, looks: Looks, layout = offeringLayout()): Offerings {
  const root = new TransformNode("offerings", scene);
  const sources = kinds(scene, looks);
  const all = Object.values(sources).flat();
  for (const m of all) {
    m.isPickable = false;
    m.isVisible = false; // the sources stay enabled, so their instances draw
  }
  const clusters = layout.map((c, i) => {
    const node = new TransformNode(`offerings-${i}`, scene);
    node.parent = root;
    node.position.set(Math.cos(c.angle) * LEDGE_RADIUS, 0, Math.sin(c.angle) * LEDGE_RADIUS);
    node.rotation.y = -c.angle - Math.PI / 2; // local x along the wall, z out towards the railing
    c.items.forEach((item, j) => {
      const piece = new TransformNode(`offerings-${i}-${j}`, scene);
      piece.parent = node;
      piece.position = new Vector3(...item.at);
      piece.rotation.y = item.turn;
      for (const m of sources[item.kind]) {
        const inst = m.createInstance(`${piece.name}-${m.name}`);
        inst.parent = piece;
        inst.isPickable = false;
      }
    });
    return node;
  });
  let shownMs = 0;
  const grow = () => smoothstep(0, APPEAR_MS, shownMs);
  root.setEnabled(false);
  return {
    root,
    get shown() {
      return grow();
    },
    update(show, pit, ms, camera) {
      shownMs = show ? Math.min(APPEAR_MS, shownMs + ms) : 0;
      root.setEnabled(shownMs > 0);
      root.position.y = pit ? LEDGE_TOP.pit : LEDGE_TOP.ground;
      const s = Math.max(0.001, grow()) * OFFERING_SCALE;
      const outside = pit && camera !== undefined && Math.hypot(camera.x, camera.z) > WALL_FACE;
      const facing = camera ? Math.atan2(camera.z, camera.x) : 0;
      clusters.forEach((c, i) => {
        c.scaling.setAll(s);
        const angle = layout[i]!.angle;
        c.setEnabled(!(outside && Math.abs(Math.atan2(Math.sin(angle - facing), Math.cos(angle - facing))) < CUTAWAY));
      });
    },
    reset() {
      shownMs = 0;
      root.setEnabled(false);
    },
    dispose() {
      root.dispose();
      for (const m of all) m.dispose();
    },
  };
}
