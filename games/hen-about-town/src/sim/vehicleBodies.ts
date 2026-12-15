import {
  Mesh,
  PhysicsBody,
  PhysicsMotionType,
  type PhysicsShape,
  PhysicsShapeBox,
  PhysicsShapeMesh,
  Quaternion,
  type Scene,
  TransformNode,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import { COLLISION_GROUPS } from "@g/physics";
import { KINDS, type Kind, LANES, type Lane, type Vehicle, xOf } from "./traffic";
import { SETTINGS } from "../settings";

/**
 * A vehicle's collision shell, in its own frame (facing +z, standing on y = 0, fitted to its kind's length): the
 * simplified triangles scripts/collider.py puts in each vehicle file. Without one, a vehicle collides as its box.
 */
export interface VehicleShape {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
}

/** Each vehicle's shape, if its file has one: the view knows which file draws which vehicle. */
export type ShapeOf = (v: Vehicle) => VehicleShape | undefined;

/** The yaw that turns a vehicle's +z to its lane's direction of travel (as the view turns its model). */
export const yawFor = (lane: Lane) => (lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2);

/** Its velocity (m/s): along its lane. What it carries her at. */
export const velocityOf = (v: Vehicle, lanes: Lane[] = LANES) => ({ x: lanes[v.lane]!.dir * v.v, y: 0, z: 0 });

export interface VehicleBodies {
  /** Before the physics step: a body for every vehicle, moving to where it now is; none for those gone. */
  sync(vehicles: readonly Vehicle[]): void;
  /** Which vehicle a body is, if it's one of theirs. */
  vehicleOf(body: PhysicsBody): Vehicle | undefined;
  readonly count: number;
  dispose(): void;
}

/**
 * The vehicles as solid, moving (animated, or kinematic) bodies: she lands on their bonnets and roofs, stands on
 * them and is stopped by their sides. The traffic rules move them; the physics only follows.
 */
export function createVehicleBodies(scene: Scene, shapeOf: ShapeOf = () => undefined, lanes: Lane[] = LANES): VehicleBodies {
  const shapes = new Map<VehicleShape | Kind, PhysicsShape>();
  const meshes: Mesh[] = [];
  const bodies = new Map<number, { node: TransformNode; body: PhysicsBody; vehicle: Vehicle }>();
  const byBody = new Map<PhysicsBody, Vehicle>();

  const shapeFor = (v: Vehicle): PhysicsShape => {
    const given = shapeOf(v);
    const key = given ?? v.kind;
    let shape = shapes.get(key);
    if (shape) return shape;
    if (given) {
      const mesh = new Mesh(`${v.kind} collider`, scene);
      Object.assign(new VertexData(), { positions: Array.from(given.positions), indices: Array.from(given.indices) }).applyToMesh(mesh);
      mesh.isVisible = false;
      meshes.push(mesh);
      shape = new PhysicsShapeMesh(mesh, scene);
    } else {
      const k = KINDS[v.kind];
      shape = new PhysicsShapeBox(new Vector3(0, k.height / 2, 0), Quaternion.Identity(), new Vector3(k.width, k.height, k.length), scene);
    }
    shape.material = { friction: SETTINGS.traffic.friction, restitution: 0 };
    shape.filterMembershipMask = COLLISION_GROUPS.mover; // a tumbling hen's parts pass through it
    shapes.set(key, shape);
    return shape;
  };

  const pose = (v: Vehicle) => {
    const lane = lanes[v.lane]!;
    return { at: new Vector3(xOf(v, lanes), 0, lane.z), turn: Quaternion.RotationYawPitchRoll(yawFor(lane), 0, 0) };
  };

  return {
    sync(vehicles) {
      const live = new Set<number>();
      for (const v of vehicles) {
        live.add(v.id);
        const { at, turn } = pose(v);
        const known = bodies.get(v.id);
        if (known) {
          known.body.setTargetTransform(at, turn);
          continue;
        }
        const node = new TransformNode(`body of vehicle ${v.id}`, scene);
        node.position.copyFrom(at);
        node.rotationQuaternion = turn;
        const body = new PhysicsBody(node, PhysicsMotionType.ANIMATED, false, scene);
        body.shape = shapeFor(v);
        bodies.set(v.id, { node, body, vehicle: v });
        byBody.set(body, v);
      }
      for (const [id, b] of bodies) {
        if (live.has(id)) continue;
        byBody.delete(b.body);
        b.body.dispose();
        b.node.dispose();
        bodies.delete(id);
      }
    },
    vehicleOf: (body) => byBody.get(body),
    get count() {
      return bodies.size;
    },
    dispose() {
      for (const b of bodies.values()) {
        b.body.dispose();
        b.node.dispose();
      }
      bodies.clear();
      byBody.clear();
      for (const s of shapes.values()) s.dispose();
      for (const m of meshes) m.dispose();
    },
  };
}
