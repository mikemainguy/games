import { type InstancedMesh, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import type { Box } from "../sim/layout";
import type { World } from "../sim/world";
import { createFence, createPicket } from "./fences";
import { HOUSE_WALLS, type Looks } from "./looks";
import { createRoof } from "./prism";

/** What the camera can't pass through. */
const SOLID = new Set<Box["kind"]>(["house", "coop", "hedge"]);
/** How high a roof rises above its eaves, per metre of depth. */
const PITCH = 0.42;
const EAVE = 0.35;

/** What the town's buildings add over the sim's boxes, to be disposed with them. */
export interface Town {
  dispose(): void;
}

/**
 * Dresses the sim's boxes (sidewalks, fences, walls, hedges, houses, the coop, the pond) and adds what only
 * shows: roofs, windows and doors. The invisible walls stay invisible.
 */
export function dressTown(scene: Scene, world: World, looks: Looks): Town {
  const node = new TransformNode("town", scene);
  const made: (Mesh | InstancedMesh)[] = [];
  const glass = MeshBuilder.CreateBox("window", { width: 1.1, height: 1.1, depth: 0.08 }, scene);
  glass.material = looks.paint("glass", "#33465a", 0.25);
  const door = MeshBuilder.CreateBox("door", { width: 1, height: 2.1, depth: 0.08 }, scene);
  door.material = looks.paint("door", "#6b3f2a");
  const picket = createPicket(scene, looks, node);
  made.push(picket);
  for (const m of [glass, door]) {
    m.parent = node;
    m.isVisible = false; // only its instances show
    made.push(m);
  }
  const add = <T extends Mesh | InstancedMesh>(m: T) => {
    m.parent = node;
    made.push(m);
    return m;
  };

  /** Windows either side of a door, on the house's south and north faces. */
  const facade = (b: Box) => {
    const cx = (b.x0 + b.x1) / 2;
    for (const [z, flip] of [[b.z0 - 0.04, 0], [b.z1 + 0.04, Math.PI]] as const) {
      const d = add(door.createInstance(`${b.name} door`));
      d.position.set(cx + 1.2, 1.05, z);
      d.rotation.y = flip;
      for (const dx of [-2.2, 2.6]) {
        const w = add(glass.createInstance(`${b.name} window`));
        w.position.set(cx + dx, 2.2, z);
        w.rotation.y = flip;
      }
    }
  };

  const roofOn = (b: Box, material = looks.roof) => {
    const depth = b.z1 - b.z0 + EAVE * 2;
    const roof = add(createRoof(`${b.name} roof`, { width: b.x1 - b.x0 + EAVE * 2, depth, height: depth * PITCH }, scene));
    roof.position.set((b.x0 + b.x1) / 2, b.y1, (b.z0 + b.z1) / 2);
    roof.material = material;
  };

  world.ground.material = looks.grass;
  world.ground.receiveShadows = true;
  world.hen.mesh.isVisible = false;
  let houses = 0;
  for (const { box, mesh } of world.boxes) {
    mesh.receiveShadows = true;
    mesh.checkCollisions = SOLID.has(box.kind); // the camera stops short of walls, rather than looking through them
    switch (box.kind) {
      case "bound":
        mesh.isVisible = false;
        break;
      case "sidewalk":
        mesh.material = looks.concrete;
        break;
      case "fence":
        mesh.isVisible = false; // the collider; pickets and rails show
        made.push(...createFence(scene, looks, box, picket, node));
        break;
      case "wall":
        mesh.material = looks.concrete;
        break;
      case "hedge":
        mesh.material = looks.hedge;
        break;
      case "pond":
        mesh.material = looks.concrete; // the stone rim; the water lies on top
        add(MeshBuilder.CreateGround(`${box.name} water`, { width: box.x1 - box.x0 - 0.6, height: box.z1 - box.z0 - 0.6 }, scene)).position.set(
          (box.x0 + box.x1) / 2,
          box.y1 + 0.01,
          (box.z0 + box.z1) / 2,
        );
        made.at(-1)!.material = looks.water;
        break;
      case "coop":
        mesh.material = looks.paint("coop", "#9c3b2e");
        roofOn(box, looks.paint("coop roof", "#4d4a44"));
        break;
      case "house":
        mesh.material = looks.paint("house", HOUSE_WALLS[houses++ % HOUSE_WALLS.length]!);
        roofOn(box);
        facade(box);
        break;
    }
  }
  return {
    dispose() {
      for (const m of made) m.dispose();
      node.dispose();
    },
  };
}
