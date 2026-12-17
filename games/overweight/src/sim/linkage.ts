import {
  type IPhysicsEnginePluginV2,
  type Mesh,
  MeshBuilder,
  PhysicsAggregate,
  PhysicsConstraint,
  PhysicsConstraintAxis,
  PhysicsConstraintAxisLimitMode,
  PhysicsConstraintType,
  PhysicsShapeType,
  PrismaticConstraint,
  Quaternion,
  type Scene,
  Vector3,
} from "@babylonjs/core";
import { createAnchor } from "./anchor";
import type { Beam } from "./beam";
import { GROUPS, inGroup } from "./groups";
import type { Vec3 } from "./vec";

export interface SliderSpec {
  name: string;
  kind: "door" | "deck";
  /** Its centre at the bottom of its travel (a door shut, a deck sunk). */
  bottom: Vec3;
  size: Vec3;
  mass: number;
  /** How far it can rise (m). */
  travel: number;
  /** Where on the beam its rod hangs from: `side`'s end, or `along` (0–1) of the way out to it. */
  side: 0 | 1;
  along?: number;
  /** The beam's angle when this is at the bottom: the rod's length is set from it. */
  bottomAngle: number;
}

export interface Slider {
  readonly mesh: Mesh;
  /** How far it has risen from the bottom (m). */
  readonly travel: number;
  /** The rod's two ends now, for the view to draw it. */
  rod(): [Vec3, Vec3];
  dispose(): void;
}

/**
 * A door or lift-bridge deck that slides straight up and down in its frame (a prismatic joint), hung from a beam by
 * a rigid rod (dec-47phqpd): as that point of the beam rises, it rises. The rod pushes too, so it's the slider's
 * stops that stop the beam. The rod is sized so that it sits at the bottom when the beam is at `bottomAngle`.
 */
export function createSlider(scene: Scene, beam: Beam, spec: SliderSpec): Slider {
  const plugin = scene.getPhysicsEngine()!.getPhysicsPlugin() as IPhysicsEnginePluginV2;
  const local = beam.ends[spec.side].scale(spec.along ?? 1);
  const atAngle = (a: number) => local.x * Math.sin(a) + local.y * Math.cos(a);
  const rise = Math.max(0, Math.min(spec.travel, atAngle(0) - atAngle(spec.bottomAngle)));

  const { bottom, size } = spec;
  const mesh = MeshBuilder.CreateBox(spec.name, { width: size.x, height: size.y, depth: size.z }, scene);
  mesh.position.set(bottom.x, bottom.y + rise, bottom.z);
  mesh.rotationQuaternion = Quaternion.Identity();
  mesh.metadata = { kind: spec.kind };
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: spec.mass, friction: 0.8, restitution: 0 }, scene);
  inGroup(aggregate.shape, "pan"); // the elf and loads meet it
  aggregate.shape.filterCollideMask &= ~GROUPS.terrain; // not the walls or floor it slides in
  const frame = createAnchor(scene, `${spec.name} frame`, bottom);
  const slide = new PrismaticConstraint(Vector3.Zero(), Vector3.Zero(), Vector3.Up(), Vector3.Up(), scene);
  frame.body.addConstraint(aggregate.body, slide);
  plugin.setAxisMode(slide, PhysicsConstraintAxis.LINEAR_X, PhysicsConstraintAxisLimitMode.LIMITED);
  plugin.setAxisMinLimit(slide, PhysicsConstraintAxis.LINEAR_X, 0);
  plugin.setAxisMaxLimit(slide, PhysicsConstraintAxis.LINEAR_X, spec.travel);

  const top = new Vector3(0, size.y / 2, 0);
  const world = (p: Vector3, m: Mesh) => Vector3.TransformCoordinates(p, m.computeWorldMatrix(true));
  const length = Vector3.Distance(world(local, beam.mesh), world(top, mesh));
  const rod = new PhysicsConstraint(PhysicsConstraintType.DISTANCE, { pivotA: local.clone(), pivotB: top.clone(), maxDistance: length }, scene);
  beam.body.addConstraint(aggregate.body, rod);

  return {
    mesh,
    get travel() {
      return mesh.position.y - bottom.y;
    },
    rod() {
      const [a, b] = [world(local, beam.mesh), world(top, mesh)];
      return [
        { x: a.x, y: a.y, z: a.z },
        { x: b.x, y: b.y, z: b.z },
      ];
    },
    dispose() {
      aggregate.dispose();
      mesh.dispose();
      frame.dispose();
    },
  };
}

