import { type Mesh, MeshBuilder, PhysicsBody, PhysicsMotionType, PhysicsShapeBox, PhysicsShapeContainer, Quaternion, type Scene, Vector3 } from "@babylonjs/core";
import { inGroup } from "./groups";

/** Which of a tray's four sides have a wall, and how high: 0 leaves that side open (a way in). */
export interface Sides {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface TraySpec {
  name: string;
  width: number;
  depth: number;
  mass: number;
  sides: Sides;
  thick?: number;
}

export interface Tray {
  readonly mesh: Mesh;
  readonly body: PhysicsBody;
  dispose(): void;
}

/**
 * A pan, cage or basket: a floor with walls round it, one dynamic body (a container of boxes) in the `pan` group.
 * Its origin is the middle of its floor's top; walls rise from there. Things rest in it and the elf stands in it.
 */
export function createTray(scene: Scene, spec: TraySpec, at: Vector3): Tray {
  const { name, width, depth, mass, sides } = spec;
  const t = spec.thick ?? 0.08;
  const mesh = MeshBuilder.CreateBox(name, { width, height: t, depth }, scene);
  mesh.position.copyFrom(at);
  mesh.rotationQuaternion = Quaternion.Identity();
  mesh.metadata = { kind: "tray" };
  const shape = new PhysicsShapeContainer(scene);
  shape.addChild(new PhysicsShapeBox(new Vector3(0, -t / 2, 0), Quaternion.Identity(), new Vector3(width, t, depth), scene));
  mesh.setPivotPoint(Vector3.Zero());
  const floor = MeshBuilder.CreateBox(`${name} floor`, { width, height: t, depth }, scene);
  floor.parent = mesh;
  floor.position.y = -t / 2;
  floor.metadata = { kind: "tray" };
  mesh.isVisible = false;
  const walls: [number, number, number, number, number][] = [
    // height, x, z, width, depth
    [sides.north, 0, depth / 2 - t / 2, width, t],
    [sides.south, 0, -depth / 2 + t / 2, width, t],
    [sides.east, width / 2 - t / 2, 0, t, depth],
    [sides.west, -width / 2 + t / 2, 0, t, depth],
  ];
  for (const [h, x, z, w, d] of walls) {
    if (h <= 0) continue;
    const centre = new Vector3(x, h / 2, z);
    shape.addChild(new PhysicsShapeBox(centre, Quaternion.Identity(), new Vector3(w, h, d), scene));
    const wall = MeshBuilder.CreateBox(`${name} wall`, { width: w, height: h, depth: d }, scene);
    wall.parent = mesh;
    wall.position.copyFrom(centre);
    wall.metadata = { kind: "tray" };
  }
  inGroup(shape, "pan");
  shape.material = { friction: 0.9, restitution: 0 };
  const body = new PhysicsBody(mesh, PhysicsMotionType.DYNAMIC, false, scene);
  body.shape = shape;
  body.setMassProperties({ mass });
  body.setAngularDamping(3);
  body.setLinearDamping(0.3);
  return {
    mesh,
    body,
    dispose() {
      body.dispose();
      shape.dispose();
      mesh.dispose(false, true);
    },
  };
}
