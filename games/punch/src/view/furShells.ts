import { type Material, type MaterialDefines, MaterialPluginBase, type Mesh } from "@babylonjs/core";

export interface FurOptions {
  /** How many shells: more is softer and costs a draw of the mesh each. */
  layers?: number;
  /** How far the outer shell stands off the skin, as a share of the mesh's longest side. */
  length?: number;
  /** Strands across the texture's width. */
  density?: number;
}

const f = (x: number) => x.toFixed(5);

/**
 * One shell of fur: pushes the skin out along its normal before the skeleton bends it, so the shell
 * follows every clip, and keeps only the strands that reach this far out. The pink face, eyes and ears
 * stay bare: pixels that are pink or near-black grow no fur.
 */
interface Shell {
  offset: number;
  layer: number;
  density: number;
}
/** Babylon asks for the shader code inside the base constructor, before this class's own fields exist. */
let building: Shell | undefined;

export class FurShellPlugin extends MaterialPluginBase {
  declare readonly shell: Shell;

  constructor(material: Material, shell: Shell) {
    building = shell;
    super(material, `FurShell${f(shell.layer)}`, 200, { FURSHELL: false });
    Object.defineProperty(this, "shell", { value: shell });
    building = undefined;
    this._enable(true);
  }

  override getClassName() {
    return "FurShellPlugin";
  }

  override prepareDefines(defines: MaterialDefines) {
    defines["FURSHELL"] = true;
  }

  override getCustomCode(shaderType: string): Record<string, string> {
    const { offset, layer, density } = building ?? this.shell;
    if (shaderType === "vertex") {
      return { CUSTOM_VERTEX_UPDATE_POSITION: `\n#ifdef NORMAL\npositionUpdated += normalUpdated * ${f(offset)};\n#endif\n` };
    }
    return {
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `
#ifdef MAINUV1
vec2 furCell = floor(vMainUV1 * ${f(density)});
float furStrand = fract(sin(dot(furCell, vec2(12.9898, 78.233))) * 43758.5453);
float furLum = dot(surfaceAlbedo, vec3(0.3, 0.59, 0.11));
bool furBare = surfaceAlbedo.r - surfaceAlbedo.g > 0.12 || furLum < 0.04;
if (furBare || furStrand < ${f(layer)} || alpha < 0.5) discard;
surfaceAlbedo *= ${f(0.75 + 0.35 * layer)};
#endif
`,
    };
  }
}

/**
 * Soft fur for a skinned mesh: copies of it, sharing its geometry and skeleton, each a little further out
 * with fewer strands. They share its parent, so they go with the model; their materials are returned to dispose.
 */
export function addFurShells(mesh: Mesh, { layers = 8, length = 0.012, density = 700 }: FurOptions = {}) {
  const meshes: Mesh[] = [];
  const materials: Material[] = [];
  const source = mesh.material;
  if (!source || mesh.getTotalVertices() === 0) return { meshes, materials };
  const size = extent(mesh.getVerticesData("position") ?? []);
  for (let i = 1; i <= layers; i++) {
    const t = i / layers;
    const material = source.clone(`${source.name}-fur${i}`)!;
    new FurShellPlugin(material, { offset: size * length * t, layer: t * 0.85, density });
    const shell = mesh.clone(`${mesh.name}-fur${i}`, mesh.parent, true);
    shell.skeleton = mesh.skeleton;
    shell.material = material;
    shell.isPickable = false;
    meshes.push(shell);
    materials.push(material);
  }
  return { meshes, materials };
}


/** The longest side of the box around the mesh's own vertices, in its own units (a skinned mesh's bounds can mislead). */
function extent(positions: ArrayLike<number>) {
  let longest = 0;
  for (let axis = 0; axis < 3; axis++) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = axis; i < positions.length; i += 3) {
      lo = Math.min(lo, positions[i]!);
      hi = Math.max(hi, positions[i]!);
    }
    if (hi > lo) longest = Math.max(longest, hi - lo);
  }
  return longest;
}
