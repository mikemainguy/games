import { type AssetContainer, Color3, Mesh, MultiMaterial, type PBRMaterial, type Scene, type TransformNode } from "@babylonjs/core";
import { KINDS, type Kind } from "../sim/traffic";

/** The user's vehicle files (scripts/vehicles.py): each one mesh facing +z on its origin, its bodywork on a `paint` material, a truck's box on `cargo`. */
export interface VehicleFiles {
  car1?: AssetContainer;
  car2?: AssetContainer;
  truck?: AssetContainer;
  tractor?: AssetContainer;
}

/** A truck's box: canvas, whatever the cab's paint. */
export const CARGO = "#e6e1d3";

/** Which file draws a vehicle: cars alternate between the two. */
export function fileFor(files: VehicleFiles, kind: Kind, id: number): AssetContainer | undefined {
  if (kind === "car") return id % 2 === 0 ? (files.car1 ?? files.car2) : (files.car2 ?? files.car1);
  return files[kind];
}

/**
 * One hidden source mesh per file and paint, for vehicles to instance: the file's mesh with
 * the glTF root's handedness and a fit to the sim's length baked into its vertices.
 */
export function createVehicleSources(scene: Scene, parent: TransformNode) {
  const sources = new Map<string, Mesh>();
  return (file: AssetContainer, kind: Kind, paint: string): Mesh | undefined => {
    const key = `${file.meshes.find((m) => m.getTotalVertices() > 0)?.name}:${kind}:${paint}`;
    const known = sources.get(key);
    if (known) return known;
    const copy = file.instantiateModelsToScene((n) => `${kind} ${n}`, true, { doNotInstantiate: true });
    const root = copy.rootNodes[0] as TransformNode | undefined;
    if (!root) return undefined;
    root.computeWorldMatrix(true);
    // The loader makes a mesh per glTF primitive (one per material): merge them, baking in the root's handedness.
    const parts = root.getChildMeshes(false).filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0);
    const mesh = parts.length ? Mesh.MergeMeshes(parts, true, true, undefined, false, true) : null;
    root.dispose();
    if (!mesh) return undefined;
    const { minimum, maximum } = mesh.refreshBoundingInfo().getBoundingInfo().boundingBox;
    mesh.scaling.setAll(KINDS[kind].length / (maximum.z - minimum.z));
    mesh.bakeCurrentTransformIntoVertices();
    for (const m of mesh.material instanceof MultiMaterial ? mesh.material.subMaterials : [mesh.material]) {
      const pbr = m as PBRMaterial | null;
      if (pbr?.name.endsWith("paint")) pbr.albedoColor = Color3.FromHexString(paint).toLinearSpace();
      if (pbr?.name.endsWith("cargo")) pbr.albedoColor = Color3.FromHexString(CARGO).toLinearSpace();
    }
    mesh.name = `${kind} ${paint}`;
    mesh.isVisible = false;
    mesh.parent = parent;
    sources.set(key, mesh);
    return mesh;
  };
}
