import { type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import type { ElfPose } from "./elfClips";
import { COLOURS, paint } from "./palette";
import { createParcel } from "./parcel";

export interface ElfLook {
  readonly root: TransformNode;
  /** Puts the look where the sim's elf is (its centre), facing its way, posed for what it's doing; `t` (s) is the clock it animates by. */
  place(at: { x: number; y: number; z: number }, facing: number, pose: ElfPose, t: number): void;
  /** Shows the elf boxed up as a present (wrapped), or gone (splashed into the cocoa). */
  show(state: "elf" | "wrapped" | "gone"): void;
  dispose(): void;
}

/** An elf made of primitives, for when its GLB isn't loaded (glbElf.ts draws that): tunic, head, ears, a pointed hat with a bobble, a scarf. About a metre tall. */
export function createElfLook(scene: Scene): ElfLook {
  const root = new TransformNode("elf look", scene);
  const body = new TransformNode("elf body", scene);
  body.parent = root;
  const part = (mesh: Mesh, colour: Exclude<keyof typeof COLOURS, "wraps">, x: number, y: number, z: number) => {
    mesh.parent = body;
    mesh.position.set(x, y, z);
    mesh.material = paint(scene, `elf ${colour}`, COLOURS[colour]);
    mesh.isPickable = false;
    return mesh;
  };
  part(MeshBuilder.CreateCylinder("tunic", { diameterTop: 0.34, diameterBottom: 0.6, height: 0.5, tessellation: 12 }, scene), "tunic", 0, -0.05, 0);
  part(MeshBuilder.CreateBox("belt", { width: 0.5, height: 0.07, depth: 0.5 }, scene), "dark", 0, -0.12, 0);
  for (const side of [-1, 1]) part(MeshBuilder.CreateBox("boot", { width: 0.14, height: 0.12, depth: 0.24 }, scene), "dark", side * 0.12, -0.3, 0.04);
  part(MeshBuilder.CreateSphere("head", { diameter: 0.36, segments: 10 }, scene), "skin", 0, 0.36, 0);
  for (const side of [-1, 1]) {
    const ear = part(MeshBuilder.CreateCylinder("ear", { diameterTop: 0, diameterBottom: 0.1, height: 0.2, tessellation: 6 }, scene), "skin", side * 0.2, 0.4, 0);
    ear.rotation.z = -side * 1.2;
    part(MeshBuilder.CreateSphere("eye", { diameter: 0.05, segments: 4 }, scene), "dark", side * 0.07, 0.39, 0.16);
  }
  part(MeshBuilder.CreateTorus("scarf", { diameter: 0.34, thickness: 0.08, tessellation: 14 }, scene), "hat", 0, 0.2, 0);
  const hat = part(MeshBuilder.CreateCylinder("hat", { diameterTop: 0, diameterBottom: 0.38, height: 0.5, tessellation: 12 }, scene), "hat", 0, 0.68, -0.04);
  hat.rotation.x = -0.35;
  part(MeshBuilder.CreateTorus("hat brim", { diameter: 0.36, thickness: 0.07, tessellation: 14 }, scene), "white", 0, 0.47, 0);
  part(MeshBuilder.CreateSphere("bobble", { diameter: 0.12, segments: 6 }, scene), "white", 0, 0.9, -0.14);

  const parcel = createParcel(scene, root);

  return {
    root,
    place(at, facing, { moving }, t) {
      root.position.set(at.x, at.y, at.z);
      root.rotation.y = facing;
      body.position.y = moving ? Math.abs(Math.sin(t * 12)) * 0.06 : 0;
      body.rotation.z = moving ? Math.sin(t * 12) * 0.08 : 0;
    },
    show(state) {
      body.setEnabled(state === "elf");
      parcel.setEnabled(state === "wrapped");
    },
    dispose() {
      root.dispose();
    },
  };
}
