import {
  Color3,
  Color4,
  type GlowLayer,
  type InstancedMesh,
  Mesh,
  MeshBuilder,
  RawTexture,
  type Scene,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

/**
 * A washi paper sky lantern's outline, spun round its axis (radius, height, m): a rounded dome narrowing a
 * little to its open mouth, where the burner hangs (iss-msy8z76, dec-k9ey8j7).
 */
export const PROFILE: readonly [number, number][] = [
  [0, 0.56],
  [0.07, 0.553],
  [0.125, 0.53],
  [0.157, 0.48],
  [0.17, 0.4],
  [0.165, 0.26],
  [0.148, 0.12],
  [0.13, 0],
];
/** Paper panels round it: the seams show as faint darker lines. */
export const PANELS = 6;
/** What the glow layer blooms for each part (it can't see each lantern's own colour). */
export const BLOOM = {
  paper: new Color4(0.5, 0.24, 0.07, 1),
  flame: new Color4(1, 0.7, 0.3, 1),
  rim: new Color4(0, 0, 0, 0),
};
/** The flame's warm light, from deep orange to near-yellow, and how much each lantern varies. */
const WARM = new Color3(1, 0.72, 0.42);

export interface LanternKit {
  /** The source meshes, drawn once each for every lantern: paper, wire rim, flame. Not drawn themselves. */
  readonly sources: Mesh[];
  /** Lets a glow layer bloom only the lanterns, warm: amber paper, a golden flame, no rim. */
  glowIn(layer: GlowLayer): void;
  /** One lantern: a node with its paper, rim and flame instanced under it. */
  make(name: string): LanternInstance;
  dispose(): void;
}

export interface LanternInstance {
  node: TransformNode;
  /** 0–1: how bright its paper and flame are this frame (its flicker, or its fading into the sky). */
  light(amount: number, hue: number): void;
  dispose(): void;
}

/** The paper's texture: soft fibres, the panel seams, and brighter towards the mouth, where the flame is. */
export function washiPixels(size = 64): Uint8Array {
  const data = new Uint8Array(size * size * 4);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // A lathe's texture runs along its outline in x (from the first point, the top, to the mouth) and round it in y.
  for (let y = 0; y < size; y++) {
    const seam = (y * PANELS) % size < PANELS * 1.2 ? 0.75 : 1;
    for (let x = 0; x < size; x++) {
      const v = x / (size - 1);
      const fibre = 1 - rand() * rand() * 0.18;
      const g = Math.round(Math.min(255, (150 + 105 * v ** 1.6) * seam * fibre));
      data.set([g, g, g, 255], (y * size + x) * 4);
    }
  }
  return data;
}

function washi(scene: Scene): RawTexture {
  const tex = RawTexture.CreateRGBATexture(washiPixels(), 64, 64, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.name = "lantern-washi";
  return tex;
}

/** One material lit from inside: its colour comes from each instance's colour, so lanterns flicker on their own. */
function glowing(scene: Scene, name: string, emissive: Color3, diffuse = new Color3(0.15, 0.12, 0.1)): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = diffuse;
  m.emissiveColor = emissive;
  m.specularColor = Color3.Black();
  return m;
}

/**
 * Builds the lantern's meshes once: paper (a lathe, both sides drawn so the open mouth shows its lit inside),
 * a thin dark wire rim at the mouth, and a small flame on its burner. Every lantern instances them, so the
 * sky full of them is three draw calls; each instance carries its own colour (`instancedBuffers.color`).
 */
export function createLanternKit(scene: Scene): LanternKit {
  const paper = MeshBuilder.CreateLathe(
    "lantern-paper",
    {
      shape: PROFILE.map(([r, y]) => new Vector3(r, y, 0)),
      tessellation: PANELS * 4,
      sideOrientation: Mesh.DOUBLESIDE,
    },
    scene,
  );
  const paperMaterial = glowing(scene, "lantern-paper", new Color3(0.95, 0.95, 0.95));
  paperMaterial.diffuseTexture = washi(scene);
  paper.material = paperMaterial;
  const mouth = PROFILE.at(-1)!;
  const rim = MeshBuilder.CreateTorus("lantern-rim", { diameter: mouth[0] * 2, thickness: 0.012, tessellation: 24 }, scene);
  rim.position.y = mouth[1];
  rim.bakeCurrentTransformIntoVertices();
  rim.material = glowing(scene, "lantern-rim", new Color3(0.12, 0.08, 0.05), new Color3(0.12, 0.09, 0.07));
  const flame = MeshBuilder.CreateSphere("lantern-flame", { diameter: 0.07, segments: 6 }, scene);
  flame.scaling.set(1, 1.7, 1);
  flame.position.y = 0.06;
  flame.bakeCurrentTransformIntoVertices();
  flame.material = glowing(scene, "lantern-flame", new Color3(1, 1, 1), Color3.Black());
  const sources = [paper, rim, flame];
  for (const m of sources) {
    m.registerInstancedBuffer("color", 4);
    m.instancedBuffers.color = new Color4(1, 1, 1, 1);
    m.isPickable = false;
    m.isVisible = false; // the sources stay enabled, so their instances draw
  }
  // The flame burns yellow-white at its heart; the paper takes the flame's warmth, the rim stays dark.
  const tint = (amount: number, hue: number) => {
    const warm = new Color3(WARM.r, WARM.g + hue * 0.12, WARM.b + hue * 0.08);
    return {
      paper: new Color4(warm.r * amount, warm.g * amount, warm.b * amount, 1),
      flame: new Color4(1, 0.85 + 0.15 * amount, 0.45 + 0.35 * amount, 1),
      rim: new Color4(0.4 + 0.6 * amount, 0.4 + 0.6 * amount, 0.4 + 0.6 * amount, 1),
    };
  };
  return {
    sources,
    glowIn(layer) {
      for (const m of sources) layer.addIncludedOnlyMesh(m);
      const bloom = new Map<Mesh, Color4>([
        [paper, BLOOM.paper],
        [flame, BLOOM.flame],
        [rim, BLOOM.rim],
      ]);
      layer.customEmissiveColorSelector = (mesh, _sub, _material, result) => {
        const source = (mesh as Mesh & { sourceMesh?: Mesh }).sourceMesh ?? (mesh as Mesh);
        result.copyFrom(bloom.get(source) ?? BLOOM.rim);
      };
    },
    make(name) {
      const node = new TransformNode(name, scene);
      const parts: Record<"paper" | "rim" | "flame", InstancedMesh> = {
        paper: paper.createInstance(`${name}-paper`),
        rim: rim.createInstance(`${name}-rim`),
        flame: flame.createInstance(`${name}-flame`),
      };
      for (const p of Object.values(parts)) {
        p.parent = node;
        p.isPickable = false;
      }
      return {
        node,
        light(amount, hue) {
          const c = tint(amount, hue);
          parts.paper.instancedBuffers.color = c.paper;
          parts.rim.instancedBuffers.color = c.rim;
          parts.flame.instancedBuffers.color = c.flame;
          parts.flame.isVisible = amount > 0.02;
        },
        dispose() {
          node.dispose();
        },
      };
    },
    dispose() {
      for (const m of sources) m.dispose(false, true);
    },
  };
}
