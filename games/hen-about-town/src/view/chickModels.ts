import { type InstancedMesh, type Mesh, MeshBuilder, Quaternion, type Scene, TransformNode, Vector3 } from "@babylonjs/core";
import { CHICK_RADIUS } from "../sim/chickRolls";
import type { Chick } from "../sim/chicks";
import { PLACES } from "../sim/layout";
import type { Looks } from "./looks";
import { easeAngle, follow } from "./pose";

/** Home, the chicks stand in a row by the coop door. */
export const homeSpot = (i: number) => ({ x: PLACES.coop.x - 1.2 + i * 0.5, y: 0, z: PLACES.coop.z - 0.6 });

/** Its body's middle, above its feet: where a rolling chick's ball is. */
const MIDDLE = new Vector3(0, 0.065, 0);

export interface ChickModels {
  /** Per frame: each chick where the sim has it, facing where it's going, hopping as it hurries; rolling, turned as its ball. */
  update(chicks: readonly Chick[], ms: number): void;
  dispose(): void;
}

/** Little yellow chicks from shapes (SPEC.md): a fluffy body, a head and a beak. */
export function createChickModels(scene: Scene, looks: Looks, count: number): ChickModels {
  const root = new TransformNode("chicks", scene);
  const shape = (m: Mesh, hex: string) => {
    m.material = looks.paint(`chick ${hex}`, hex, 1);
    m.parent = root;
    m.isVisible = false;
    return m;
  };
  const body = shape(MeshBuilder.CreateSphere("chick body", { diameterX: 0.13, diameterY: 0.12, diameterZ: 0.15, segments: 8 }, scene), "#f2d45c");
  const head = shape(MeshBuilder.CreateSphere("chick head", { diameter: 0.09, segments: 8 }, scene), "#f6dc6a");
  const beak = shape(MeshBuilder.CreateCylinder("chick beak", { diameterTop: 0, diameterBottom: 0.025, height: 0.04, tessellation: 5 }, scene), "#e48c2a");
  const made: { node: TransformNode; parts: InstancedMesh[]; yaw: number; hop: number; last: { x: number; z: number } }[] = [];
  for (let i = 0; i < count; i++) {
    const node = new TransformNode(`chick ${i}`, scene);
    node.parent = root;
    const part = (src: Mesh, y: number, z: number) => {
      const p = src.createInstance(`chick ${i} part`);
      p.parent = node;
      p.position.set(0, y, z);
      return p;
    };
    const b = part(beak, 0.15, 0.085);
    b.rotation.x = Math.PI / 2;
    made.push({ node, parts: [part(body, 0.065, 0), part(head, 0.15, 0.04), b], yaw: 0, hop: 0, last: { x: 0, z: 0 } });
  }
  return {
    update(chicks, ms) {
      chicks.forEach((c, i) => {
        const m = made[i];
        if (!m) return;
        if (c.turn) {
          m.node.rotationQuaternion = Quaternion.FromArray(c.turn);
          m.node.position.set(c.x, c.y + CHICK_RADIUS, c.z).subtractInPlace(MIDDLE.applyRotationQuaternion(m.node.rotationQuaternion));
          m.last = { x: c.x, z: c.z };
          return;
        }
        m.node.rotationQuaternion = null;
        const at = c.state === "home" ? homeSpot(i) : c;
        const dx = at.x - m.last.x;
        const dz = at.z - m.last.z;
        const moving = Math.hypot(dx, dz) > 0.002;
        if (moving) m.yaw = easeAngle(m.yaw, Math.atan2(dx, dz), follow(ms, 60));
        m.hop = moving ? m.hop + ms / 1000 : 0;
        m.node.position.set(at.x, at.y + Math.abs(Math.sin(m.hop * 14)) * 0.05, at.z);
        m.node.rotation.y = c.state === "home" ? Math.PI : m.yaw;
        m.last = { x: at.x, z: at.z };
      });
    },
    dispose: () => root.dispose(),
  };
}
