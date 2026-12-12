import { MeshBuilder, type Scene, TransformNode, type Vector3 } from "@babylonjs/core";
import { COLORS, type Looks } from "./looks";

export interface TrustBar {
  readonly node: TransformNode;
  /** Shows `trust` (0–1) as a filling bar, or hides it. */
  set(trust: number, visible: boolean): void;
}

const BAR_WIDTH = 0.8;

/** A small bar that always faces the camera: how much a shy monkey trusts Punch. */
export function createTrustBar(scene: Scene, looks: Looks, name: string): TrustBar {
  const node = new TransformNode(`${name}-trust`, scene);
  node.billboardMode = TransformNode.BILLBOARDMODE_ALL;
  const back = MeshBuilder.CreatePlane(`${name}-trust-back`, { width: BAR_WIDTH + 0.06, height: 0.14 }, scene);
  back.material = looks.flat("trust-back", "#2a2230", 0.6);
  back.parent = node;
  const fill = MeshBuilder.CreatePlane(`${name}-trust-fill`, { width: BAR_WIDTH, height: 0.08 }, scene);
  const fillMat = looks.flat("trust-fill", COLORS.heart, 1);
  fillMat.disableLighting = true; // the bar's own colour, whatever the light
  fill.material = fillMat;
  fill.parent = node;
  fill.position.z = -0.01; // in front of the back, towards the camera
  for (const mesh of [back, fill]) mesh.isPickable = false;
  return {
    node,
    set(trust, visible) {
      node.setEnabled(visible);
      fill.scaling.x = Math.max(0.001, trust);
      fill.position.x = -(1 - trust) * (BAR_WIDTH / 2);
    },
  };
}

interface Heart {
  node: TransformNode;
  ageMs: number;
  drift: number;
}

export interface Hearts {
  /** A little burst of hearts rising from `at`. */
  burst(at: Vector3): void;
  update(ms: number): void;
  readonly count: number;
  dispose(): void;
}

const HEART_LIFE_MS = 1800;

/** Hearts: two spheres and a cone, cloned per burst and gone after a couple of seconds. */
export function createHearts(scene: Scene, looks: Looks): Hearts {
  const parts = [
    MeshBuilder.CreateSphere("heart-l", { diameter: 0.14, segments: 8 }, scene),
    MeshBuilder.CreateSphere("heart-r", { diameter: 0.14, segments: 8 }, scene),
    MeshBuilder.CreateCylinder("heart-tip", { diameterTop: 0.25, diameterBottom: 0, height: 0.17, tessellation: 12 }, scene),
  ];
  parts[0]!.position.set(-0.055, 0.04, 0);
  parts[1]!.position.set(0.055, 0.04, 0);
  parts[2]!.position.set(0, -0.06, 0);
  const template = new TransformNode("heart", scene);
  for (const p of parts) {
    p.parent = template;
    p.material = looks.flat("heart", COLORS.heart, 0.7);
    p.isPickable = false;
  }
  template.setEnabled(false);
  const hearts: Heart[] = [];
  let made = 0;

  return {
    burst(at) {
      for (let i = 0; i < 5; i++) {
        const node = template.clone(`heart-${made++}`, null)!;
        node.setEnabled(true);
        node.billboardMode = TransformNode.BILLBOARDMODE_Y;
        node.position.set(at.x + (i - 2) * 0.16, at.y + 0.2 + (i % 2) * 0.12, at.z);
        hearts.push({ node, ageMs: -i * 90, drift: (i - 2) * 0.12 });
      }
    },
    update(ms) {
      for (const h of hearts) {
        h.ageMs += ms;
        const s = Math.max(0, Math.min(1, h.ageMs / 200)) * (1 - Math.max(0, (h.ageMs - HEART_LIFE_MS * 0.7) / (HEART_LIFE_MS * 0.3)));
        h.node.scaling.setAll(Math.max(0.001, s));
        h.node.position.y += (ms / 1000) * 0.7;
        h.node.position.x += (ms / 1000) * h.drift;
      }
      for (let i = hearts.length - 1; i >= 0; i--) {
        if (hearts[i]!.ageMs < HEART_LIFE_MS) continue;
        hearts[i]!.node.dispose();
        hearts.splice(i, 1);
      }
    },
    get count() {
      return hearts.length;
    },
    dispose() {
      for (const h of hearts) h.node.dispose();
      hearts.length = 0;
    },
  };
}
