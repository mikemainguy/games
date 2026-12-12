import {
  Mesh,
  MeshBuilder,
  PhysicsBody,
  PhysicsMotionType,
  PhysicsShapeBox,
  PhysicsShapeContainer,
  PhysicsShapeConvexHull,
  Quaternion,
  type Scene,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import type { ShapeName } from "./bag";
import { SHAPES, wedgeCorners } from "./shapes";

export const BLOCK_FRICTION = 0.8;
export const BLOCK_RESTITUTION = 0.05;

/** The wedge's eight faces, as corner indices from wedgeCorners, wound outward. */
const WEDGE_FACES = [
  [0, 2, 1], // back triangle (z-)
  [3, 4, 5], // front triangle (z+)
  [0, 1, 4, 3], // bottom
  [0, 3, 5, 2], // square side (x-)
  [1, 2, 5, 4], // slope
];

function wedgeMesh(name: string, scene: Scene): Mesh {
  const corners = wedgeCorners(SHAPES.wedge.wedge!);
  const positions: number[] = [];
  const indices: number[] = [];
  for (const face of WEDGE_FACES) {
    const base = positions.length / 3;
    for (const i of face) positions.push(...corners[i]!);
    for (let k = 1; k + 1 < face.length; k++) indices.push(base, base + k + 1, base + k);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const mesh = new Mesh(name, scene);
  Object.assign(new VertexData(), { positions, indices, normals }).applyToMesh(mesh);
  return mesh;
}

/** A block's mesh, centred on its bounding box. It has no body until it is dropped. */
export function createBlockMesh(scene: Scene, shape: ShapeName, name: string): Mesh {
  const spec = SHAPES[shape];
  if (spec.wedge) return wedgeMesh(name, scene);
  const boxes = spec.parts.map(({ size: [width, height, depth], at }, i) => {
    const part = MeshBuilder.CreateBox(`${name}-${i}`, { width, height, depth }, scene);
    part.position.set(...at);
    return part;
  });
  if (boxes.length === 1) {
    boxes[0]!.name = name;
    boxes[0]!.position.setAll(0);
    return boxes[0]!;
  }
  const merged = Mesh.MergeMeshes(boxes, true)!;
  merged.name = name;
  return merged;
}

/** Gives a hanging block its dynamic body where it hangs; it falls from there. */
export function makeDynamic(mesh: Mesh, shape: ShapeName, scene: Scene): PhysicsBody {
  const spec = SHAPES[shape];
  const physicsShape = spec.wedge ? new PhysicsShapeConvexHull(mesh, scene) : new PhysicsShapeContainer(scene);
  if (physicsShape instanceof PhysicsShapeContainer) {
    for (const { size, at } of spec.parts) {
      physicsShape.addChild(
        new PhysicsShapeBox(Vector3.Zero(), Quaternion.Identity(), new Vector3(...size), scene),
        new Vector3(...at),
      );
    }
  }
  physicsShape.material = { friction: BLOCK_FRICTION, restitution: BLOCK_RESTITUTION };
  const body = new PhysicsBody(mesh, PhysicsMotionType.DYNAMIC, false, scene);
  body.shape = physicsShape;
  body.setMassProperties({ mass: spec.mass });
  return body;
}
