import { type AssetContainer, Color3, Matrix, Mesh, MultiMaterial, type PBRMaterial, type Scene, type TransformNode, Vector3 } from "@babylonjs/core";
import { KINDS, type Kind } from "../sim/traffic";

/**
 * The user's vehicle files (scripts/vehicles.py): a body facing +z on its origin, its bodywork on a `paint`
 * material (a truck's box on `cargo`), and its wheels as nodes "wheel 0", "wheel 1"…, each on its axle.
 */
export interface VehicleFiles {
  car1?: AssetContainer;
  car2?: AssetContainer;
  truck?: AssetContainer;
  tractor?: AssetContainer;
}

/** A wheel to roll: its mesh pivots on its axle, which sits `at` in the vehicle's frame. */
export interface WheelSource {
  mesh: Mesh;
  at: Vector3;
  radius: number;
}

/** What a vehicle instances: hidden meshes, fitted to the sim's length. */
export interface VehicleSource {
  body: Mesh;
  wheels: WheelSource[];
}

/** A truck's box: canvas, whatever the cab's paint. */
export const CARGO = "#e6e1d3";

/** Which file draws a vehicle: cars alternate between the two. */
export function fileFor(files: VehicleFiles, kind: Kind, id: number): AssetContainer | undefined {
  if (kind === "car") return id % 2 === 0 ? (files.car1 ?? files.car2) : (files.car2 ?? files.car1);
  return files[kind];
}

const geometry = (node: TransformNode) => [node, ...node.getChildMeshes(false)].filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0);
/** The loader makes a mesh per glTF primitive (one per material): merge them, baking in the root's handedness. */
const merge = (parts: Mesh[]) => (parts.length ? Mesh.MergeMeshes(parts, true, true, undefined, false, true) : null);

function paintWith(mesh: Mesh, paint: string) {
  for (const m of mesh.material instanceof MultiMaterial ? mesh.material.subMaterials : [mesh.material]) {
    const pbr = m as PBRMaterial | null;
    if (pbr?.name.endsWith("paint")) pbr.albedoColor = Color3.FromHexString(paint).toLinearSpace();
    if (pbr?.name.endsWith("cargo")) pbr.albedoColor = Color3.FromHexString(CARGO).toLinearSpace();
  }
}

/** One set of hidden sources per file and paint, for vehicles to instance. */
export function createVehicleSources(scene: Scene, parent: TransformNode) {
  const sources = new Map<AssetContainer, Map<string, VehicleSource>>();
  return (file: AssetContainer, kind: Kind, paint: string): VehicleSource | undefined => {
    const known = sources.get(file)?.get(paint);
    if (known) return known;
    const copy = file.instantiateModelsToScene((n) => `${kind} ${n}`, true, { doNotInstantiate: true });
    const root = copy.rootNodes[0] as TransformNode | undefined;
    if (!root) return undefined;
    root.computeWorldMatrix(true);
    const nodes = root.getChildTransformNodes(true).concat(root.getChildMeshes(true).filter((m) => m instanceof Mesh));
    const isWheel = (n: TransformNode) => / wheel \d+$/.test(n.name);
    const body = merge(nodes.filter((n) => !isWheel(n)).flatMap(geometry));
    const wheels = nodes.filter(isWheel).map((n) => merge(geometry(n)));
    root.dispose();
    if (!body) return undefined;
    const { minimum, maximum } = body.refreshBoundingInfo().getBoundingInfo().boundingBox;
    const fit = KINDS[kind].length / (maximum.z - minimum.z);
    body.bakeTransformIntoVertices(Matrix.Scaling(fit, fit, fit));
    const hide = (m: Mesh, name: string) => {
      paintWith(m, paint);
      m.name = name;
      m.isVisible = false;
      m.parent = parent;
      return m;
    };
    const source: VehicleSource = {
      body: hide(body, `${kind} ${paint}`),
      wheels: wheels.flatMap((w, i) => {
        if (!w) return [];
        const box = w.refreshBoundingInfo().getBoundingInfo().boundingBox;
        const axle = box.center.clone();
        w.bakeTransformIntoVertices(Matrix.Translation(-axle.x, -axle.y, -axle.z).multiply(Matrix.Scaling(fit, fit, fit)));
        return [{ mesh: hide(w, `${kind} ${paint} wheel ${i}`), at: axle.scale(fit), radius: box.extendSize.y * fit }];
      }),
    };
    if (!sources.has(file)) sources.set(file, new Map());
    sources.get(file)!.set(paint, source);
    return source;
  };
}
