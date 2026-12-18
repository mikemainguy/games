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
import { type Sides, createTray } from "./tray";
import type { Vec3 } from "./vec";

export interface SliderSpec {
  name: string;
  kind: "door" | "deck" | "bucket";
  /** Its centre at the bottom of its travel (a door shut, a deck sunk); a bucket's floor. */
  bottom: Vec3;
  /** A box's size; a bucket's width (x) and depth (z). */
  size: Vec3;
  /** A bucket's walls: it's then a tray, not a box. */
  sides?: Sides;
  mass: number;
  /** How far it can rise (m). */
  travel: number;
  /** Where on the beam its rod hangs from: `side`'s end, or `along` (0–1) of the way out to it. */
  side: 0 | 1;
  along?: number;
  /** The beam's angle when this is at the bottom: the rod's length is set from it. */
  bottomAngle: number;
  /**
   * The beam's angle to start it at (default 0, level). Start a deck at `bottomAngle` and what sits on it isn't
   * dropped as the room settles: the rod pulls the beam there instead.
   */
  startAngle?: number;
  /** Where on it the rod hooks on, from its centre (default: the middle of a box's top, or above a bucket). */
  hook?: Vec3;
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
 * A door, lift deck or counterweight bucket that slides straight up and down in its frame (a prismatic joint), hung
 * from a beam by a rope (dec-47phqpd): as that point of the beam rises, it rises. The rope only pulls, so it's the
 * slider's stops, and its weight, that stop the beam. The rope is sized so that it sits at the bottom when the beam
 * is at `bottomAngle`. Its frame keeps it from swinging or tipping, whatever lands in it or stands on it.
 */
export function createSlider(scene: Scene, beam: Beam, spec: SliderSpec): Slider {
  const plugin = scene.getPhysicsEngine()!.getPhysicsPlugin() as IPhysicsEnginePluginV2;
  const local = beam.ends[spec.side].scale(spec.along ?? 1);
  const atAngle = (a: number) => local.x * Math.sin(a) + local.y * Math.cos(a);
  const riseAt = (a: number) => Math.max(0, Math.min(spec.travel, atAngle(a) - atAngle(spec.bottomAngle)));

  const { bottom, size } = spec;
  const at = new Vector3(bottom.x, bottom.y + riseAt(spec.startAngle ?? 0), bottom.z);
  const part = spec.sides ? bucket(scene, spec, at) : box(scene, spec, at);
  const { mesh, body } = part;
  const frame = createAnchor(scene, `${spec.name} frame`, bottom);
  const slide = new PrismaticConstraint(Vector3.Zero(), Vector3.Zero(), Vector3.Up(), Vector3.Up(), scene);
  frame.body.addConstraint(body, slide);
  plugin.setAxisMode(slide, PhysicsConstraintAxis.LINEAR_X, PhysicsConstraintAxisLimitMode.LIMITED);
  plugin.setAxisMinLimit(slide, PhysicsConstraintAxis.LINEAR_X, 0);
  plugin.setAxisMaxLimit(slide, PhysicsConstraintAxis.LINEAR_X, spec.travel);

  const hook = spec.hook ? new Vector3(spec.hook.x, spec.hook.y, spec.hook.z) : new Vector3(0, spec.sides ? 1 : size.y / 2, 0);
  const world = (p: Vector3, m: Mesh) => Vector3.TransformCoordinates(p, m.computeWorldMatrix(true));
  // Sized where the level beam would hold it.
  const length = Vector3.Distance(world(local, beam.mesh), new Vector3(bottom.x, bottom.y + riseAt(0), bottom.z).addInPlace(hook));
  const rod = new PhysicsConstraint(PhysicsConstraintType.DISTANCE, { pivotA: local.clone(), pivotB: hook.clone(), maxDistance: length }, scene);
  beam.body.addConstraint(body, rod);

  return {
    mesh,
    get travel() {
      return mesh.position.y - bottom.y;
    },
    rod() {
      const [a, b] = [world(local, beam.mesh), world(hook, mesh)];
      return [
        { x: a.x, y: a.y, z: a.z },
        { x: b.x, y: b.y, z: b.z },
      ];
    },
    dispose() {
      part.dispose();
      frame.dispose();
    },
  };
}

function box(scene: Scene, spec: SliderSpec, at: Vector3) {
  const { size } = spec;
  const mesh = MeshBuilder.CreateBox(spec.name, { width: size.x, height: size.y, depth: size.z }, scene);
  mesh.position.copyFrom(at);
  mesh.rotationQuaternion = Quaternion.Identity();
  mesh.metadata = { kind: spec.kind };
  const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: spec.mass, friction: 0.8, restitution: 0 }, scene);
  inGroup(aggregate.shape, "pan"); // the elf and loads meet it
  aggregate.shape.filterCollideMask &= ~GROUPS.terrain; // not the walls or floor it slides in
  return {
    mesh,
    body: aggregate.body,
    dispose() {
      aggregate.dispose();
      mesh.dispose();
    },
  };
}

function bucket(scene: Scene, spec: SliderSpec, at: Vector3) {
  const tray = createTray(scene, { name: spec.name, width: spec.size.x, depth: spec.size.z, mass: spec.mass, sides: spec.sides! }, at);
  tray.body.shape!.filterCollideMask &= ~GROUPS.terrain;
  return tray;
}
