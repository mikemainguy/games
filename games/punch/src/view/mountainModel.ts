import { type AbstractMesh, type ArcRotateCamera, type AssetContainer, type Light, type Material, type Scene, SpotLight, TransformNode, type Vector3 } from "@babylonjs/core";
import type { World } from "../sim/world";

/** How bright the lamps get at full dusk: the GLB says where they are and their colour, the game says how bright (iss-0am8850). */
export const LAMP_INTENSITY = { spot: 60, point: 8 } as const;
/** How far each kind of lamp reaches, unless the GLB's extras say. */
const LAMP_RANGE = { spot: 14, point: 5 } as const;
/** The pit wall is this tall: the meadow and trees outside stand at its top, where the visitors walk. */
export const PIT_DEPTH = 3;
/** Railing segments within this angle of the camera, seen from the middle, lift away when the camera is outside the wall. */
export const CUTAWAY = 0.6;
/** The pit wall's inner face, and how high a sightline into the pit must pass over it (its cap, with room to spare). */
export const WALL_FACE = 13;
export const SIGHTLINE = PIT_DEPTH + 0.45;
/** How far the camera tips up per step while its view is still blocked, and how far it swings round per frame when that isn't enough. */
const TIP = 0.02;
const SWING = 0.04;

/**
 * Whether the line from `target` out to an ArcRotateCamera at (alpha, beta, radius) passes under the pit wall's
 * top: like a visitor at the railing, the camera has to look over the wall into the pit.
 */
export function sightBlocked(target: { x: number; y: number; z: number }, alpha: number, beta: number, radius: number): boolean {
  const out = { x: Math.cos(alpha) * Math.sin(beta) * radius, y: Math.cos(beta) * radius, z: Math.sin(alpha) * Math.sin(beta) * radius };
  // Where along that line (0 at the target, 1 at the camera) it crosses the wall's face, if it does.
  const a = out.x * out.x + out.z * out.z;
  const b = 2 * (target.x * out.x + target.z * out.z);
  const c = target.x * target.x + target.z * target.z - WALL_FACE * WALL_FACE;
  const d = b * b - 4 * a * c;
  if (a === 0 || d < 0) return false;
  const k = (-b + Math.sqrt(d)) / (2 * a);
  return k > 0 && k < 1 && target.y + out.y * k < SIGHTLINE;
}

export interface MountainModel {
  /** The sculpted lamp-lit rock, when this world is Monkey Mountain; it stands over the sim's plain pieces and hides them. */
  dress(world: World): void;
  /** Per frame: the lamps are off by day and come up with the dusk (0–1); the wall between the camera and the pit lifts away. */
  update(dusk: number, camera: ArcRotateCamera): void;
}

/**
 * Monkey Mountain's look (`?enclosure=2`, dec-8jj0qe6), sculpted in Blender over the sim's blockout and
 * loaded once. Its axes already match the game's, so the view only turns it by the layout's `turn`. The
 * sim's pieces stay the truth for where monkeys stand; the GLB only draws them (iss-jzygpb2).
 */
export function createMountainModel(scene: Scene, container: AssetContainer): MountainModel {
  const root = new TransformNode("mountain-model", scene);
  container.addAllToScene();
  for (const node of container.rootNodes) node.parent = root;
  root.setEnabled(false);
  const lamps = container.lights.filter((l) => l.name.startsWith("lamp-"));
  const named = (pattern: RegExp) => container.meshes.filter((m) => pattern.test(m.name));
  const rock = named(/^(mountain-rock|enclosure-floor)/); // what the lamps light: the rock and the floor round it
  // Each wall segment is a node over its concrete and steel; segment 00 holds the meshes the others instance.
  const walls = container.transformNodes.filter((n) => /^pit-wall-\d+$/.test(n.name)).map((n) => n.getChildMeshes(true));
  const hasFloor = named(/^enclosure-floor/).length > 0;
  for (const lamp of lamps) {
    const kind = lamp instanceof SpotLight ? "spot" : "point";
    const extras = (lamp.metadata as { gltf?: { extras?: { range?: number } } } | null)?.gltf?.extras;
    lamp.range = extras?.range ?? LAMP_RANGE[kind];
    lamp.includedOnlyMeshes = rock; // the lamps light the rock they're aimed at, not every material in the scene
    lamp.metadata = { ...(lamp.metadata as object), peak: LAMP_INTENSITY[kind] };
  }
  // The sun and sky, plus the lamps: more than Babylon's default four lights on the rock.
  for (const m of new Set(rock.map((r) => r.material).filter((m): m is Material => m !== null))) {
    (m as Material & { maxSimultaneousLights?: number }).maxSimultaneousLights = 2 + lamps.length;
  }
  const peak = (l: Light) => (l.metadata as { peak: number }).peak;
  /** The v1 decor (decor.ts): a low fence and a meadow at ground level. In the pit, its trees stand up at the visitors' level. */
  const decor = (pit: boolean) => {
    const node = scene.getTransformNodeByName("decor");
    if (!node) return;
    node.position.y = pit ? PIT_DEPTH : 0;
    for (const m of node.getChildMeshes(true)) if (/^(meadow|fence-)/.test(m.name)) m.isVisible = !pit;
  };
  /** Where the camera looks: the node it follows (the view's focus on Punch), else its own target. */
  const targetOf = (camera: ArcRotateCamera): Vector3 => {
    const locked = camera.lockedTarget as { computeWorldMatrix?: (force: boolean) => unknown; getAbsolutePosition?: () => Vector3 } | null;
    locked?.computeWorldMatrix?.(true); // this frame's, not the last render's
    return locked?.getAbsolutePosition?.() ?? camera.target;
  };
  const blocked = (camera: ArcRotateCamera, beta: number) => sightBlocked(targetOf(camera), camera.alpha, beta, camera.radius);
  const angleOf = (m: AbstractMesh) => {
    const c = m.getBoundingInfo().boundingBox.centerWorld;
    return Math.atan2(c.z, c.x);
  };
  return {
    dress(world) {
      const mountain = world.layout.slabs.length > 0;
      root.setEnabled(mountain);
      decor(mountain && hasFloor);
      if (!mountain) return;
      if (hasFloor) world.terrain.ground.isVisible = false;
      root.rotation.y = -world.layout.turn; // the layout turns from +x towards +z; Babylon's yaw turns the other way
      world.layout.slabs.forEach((slab, i) => {
        if (slab.kind === "rock") world.terrain.slabs[i]!.isVisible = false;
      });
      for (const boulder of world.terrain.perches) boulder.isVisible = false;
    },
    update(dusk, camera) {
      for (const lamp of lamps) {
        lamp.intensity = peak(lamp) * dusk;
        lamp.setEnabled(dusk > 0.01);
      }
      if (!root.isEnabled()) return;
      const floor = camera.lowerBetaLimit ?? 0;
      while (camera.beta - TIP > floor && blocked(camera, camera.beta)) camera.beta -= TIP;
      // Tipped up as far as it goes and still blocked (Punch at the wall's foot): swing round over the pit to look out at him.
      if (blocked(camera, camera.beta)) {
        const t = targetOf(camera);
        const inward = Math.atan2(-t.z, -t.x);
        camera.alpha += Math.max(-SWING, Math.min(SWING, Math.atan2(Math.sin(inward - camera.alpha), Math.cos(inward - camera.alpha))));
      }
      const at = camera.position;
      const outside = Math.hypot(at.x, at.z) > WALL_FACE;
      const facing = Math.atan2(at.z, at.x);
      for (const parts of walls) {
        const angle = angleOf(parts[0]!);
        const off = Math.abs(Math.atan2(Math.sin(angle - facing), Math.cos(angle - facing)));
        for (const part of parts) part.isVisible = !(outside && off < CUTAWAY); // isVisible, not disabled: instances still draw
      }
    },
  };
}
