import { type InstancedMesh, type Material, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { KINDS, type Kind, LANES, type Vehicle, xOf } from "../sim/traffic";
import { type Looks, PAINTS } from "./looks";
import { type VehicleFiles, createVehicleSources, fileFor } from "./vehicleModels";

/** A part of a vehicle: a box in the vehicle's frame (x across, z forwards), painted or not. */
type Part = { w: number; h: number; d: number; y: number; z: number; paint?: true; material?: "glass" | "tyre" | "lamp" | "tail" };

/** Without the user's files: a body and a glass cabin for a car, a cab and a box for a truck, a bonnet and a tall cab for a tractor. */
const PARTS: Record<Kind, Part[]> = {
  car: [
    { w: 1.9, h: 0.62, d: 4.6, y: 0.62, z: 0, paint: true },
    { w: 1.7, h: 0.5, d: 2.3, y: 1.18, z: -0.25, material: "glass" },
    { w: 1.62, h: 0.06, d: 2.15, y: 1.45, z: -0.25, paint: true },
    { w: 1.6, h: 0.14, d: 0.06, y: 0.72, z: 2.3, material: "lamp" },
    { w: 1.6, h: 0.14, d: 0.06, y: 0.72, z: -2.3, material: "tail" },
  ],
  truck: [
    { w: 2.5, h: 2.4, d: 2.2, y: 1.6, z: 3.4, paint: true },
    { w: 2.3, h: 0.8, d: 0.06, y: 2.2, z: 4.5, material: "glass" },
    { w: 2.5, h: 2.9, d: 6.4, y: 1.9, z: -1.3, paint: true },
    { w: 2.1, h: 0.14, d: 0.06, y: 0.9, z: 4.5, material: "lamp" },
  ],
  tractor: [
    { w: 1.2, h: 0.9, d: 2, y: 1.15, z: 1.1, paint: true },
    { w: 1.5, h: 1.3, d: 1.5, y: 2.2, z: -0.9, material: "glass" },
    { w: 1.6, h: 0.08, d: 1.6, y: 2.9, z: -0.9, paint: true },
    { w: 1, h: 0.12, d: 0.06, y: 1.3, z: 2.1, material: "lamp" },
  ],
};
const WHEELS: Record<Kind, number[]> = { car: [1.45, -1.45], truck: [3.4, -1.2, -2.7], tractor: [1.3, -1] };
const WHEEL_RADIUS: Record<Kind, number> = { car: 0.33, truck: 0.5, tractor: 0.55 };

export interface Vehicles {
  /** Per frame: one model per vehicle in the sim, where it is. */
  update(vehicles: readonly Vehicle[]): void;
  dispose(): void;
}

export function createVehicles(scene: Scene, looks: Looks, files: VehicleFiles = {}): Vehicles {
  const root = new TransformNode("traffic", scene);
  const fromFile = createVehicleSources(scene, root);
  const materials: Record<NonNullable<Part["material"]>, Material> = {
    glass: looks.paint("windscreen", "#1f2a33", 0.15),
    tyre: looks.paint("tyre", "#1b1b1c", 0.9),
    lamp: looks.glow("headlamp", "#fff6d8"),
    tail: looks.glow("tail lamp", "#c0261e"),
  };
  const sources = new Map<string, Mesh>();
  /** One hidden source per part shape and material: every vehicle's parts are its instances. */
  const source = (key: string, make: () => Mesh, material: Material) => {
    let m = sources.get(key);
    if (!m) {
      m = make();
      m.material = material;
      m.isVisible = false;
      m.parent = root;
      sources.set(key, m);
    }
    return m;
  };
  const models = new Map<number, { node: TransformNode; parts: InstancedMesh[] }>();

  const build = (v: Vehicle) => {
    const node = new TransformNode(`vehicle ${v.id}`, scene);
    node.parent = root;
    const parts: InstancedMesh[] = [];
    const file = fileFor(files, v.kind, v.id);
    const whole = file && fromFile(file, v.kind, PAINTS[v.paint % PAINTS.length]!);
    if (whole) {
      const p = whole.createInstance(`vehicle ${v.id} body`);
      p.parent = node;
      models.set(v.id, { node, parts: [p] });
      return;
    }
    const place = (src: Mesh, x: number, y: number, z: number) => {
      const p = src.createInstance(`vehicle ${v.id} part`);
      p.parent = node;
      p.position.set(x, y, z);
      parts.push(p);
      return p;
    };
    PARTS[v.kind].forEach((p, i) => {
      const material = p.paint ? looks.paint(`paint ${v.paint}`, PAINTS[v.paint % PAINTS.length]!, 0.35) : materials[p.material!];
      const src = source(`${v.kind}:${i}:${p.paint ? v.paint : p.material}`, () => MeshBuilder.CreateBox("part", { width: p.w, height: p.h, depth: p.d }, scene), material);
      place(src, 0, p.y, p.z);
    });
    const r = WHEEL_RADIUS[v.kind];
    const wheel = source(`${v.kind}:wheel`, () => MeshBuilder.CreateCylinder("wheel", { diameter: r * 2, height: 0.26, tessellation: 14 }, scene), materials.tyre);
    for (const z of WHEELS[v.kind]) for (const x of [-1, 1]) place(wheel, x * (KINDS[v.kind].width / 2 - 0.1), r, z).rotation.z = Math.PI / 2;
    models.set(v.id, { node, parts });
  };

  return {
    update(vehicles) {
      const live = new Set<number>();
      for (const v of vehicles) {
        live.add(v.id);
        if (!models.has(v.id)) build(v);
        const { node } = models.get(v.id)!;
        const lane = LANES[v.lane]!;
        node.position.set(xOf(v), 0, lane.z);
        node.rotation.y = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2; // modelled facing +z
      }
      for (const [id, m] of models) {
        if (live.has(id)) continue;
        m.node.dispose();
        models.delete(id);
      }
    },
    dispose() {
      for (const m of models.values()) m.node.dispose();
      models.clear();
      root.dispose();
    },
  };
}
