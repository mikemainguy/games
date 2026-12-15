import { type InstancedMesh, type Mesh, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { type Box, ROOF } from "../sim/layout";
import { GATE } from "../sim/gate";
import type { World } from "../sim/world";
import type { BuildingFiles } from "./buildings";
import { createFence, createPicket } from "./fences";
import type { Looks } from "./looks";
import { placeBuilding } from "./buildings";
import { createRoof } from "./prism";

/** What the camera can't pass through. */
/** How high a roof rises above its eaves, per metre of depth. */
const { pitch: PITCH, eave: EAVE } = ROOF;

/** What the town's buildings add over the sim's boxes, to be disposed with them. */
export interface Town {
  dispose(): void;
}

/**
 * Dresses the sim's boxes (sidewalks, fences, walls, hedges, the coop, the pond, and her yard's gate; a level's buildings, from their models) and adds what only
 * shows: roofs, windows and doors. The invisible walls stay invisible.
 */
export function dressTown(scene: Scene, world: World, looks: Looks, buildings: BuildingFiles = {}): Town {
  const node = new TransformNode("town", scene);
  const made: (Mesh | InstancedMesh | TransformNode)[] = [];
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

  const roofOn = (b: Box, material = looks.roof) => {
    const depth = b.z1 - b.z0 + EAVE * 2;
    const roof = add(createRoof(`${b.name} roof`, { width: b.x1 - b.x0 + EAVE * 2, depth, height: depth * PITCH }, scene));
    roof.position.set((b.x0 + b.x1) / 2, b.y1, (b.z0 + b.z1) / 2);
    roof.material = material;
  };

  world.ground.material = looks.grass;
  world.ground.receiveShadows = true;
  world.hen.mesh.isVisible = false;
  for (const { box, mesh } of world.boxes) {
    mesh.receiveShadows = true;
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
        {
          const water = add(MeshBuilder.CreateGround(`${box.name} water`, { width: box.x1 - box.x0 - 0.6, height: box.z1 - box.z0 - 0.6 }, scene));
          water.position.set((box.x0 + box.x1) / 2, box.y1 + 0.01, (box.z0 + box.z1) / 2);
          water.material = looks.water;
        }
        break;
      case "coop":
        mesh.material = looks.paint("coop", "#9c3b2e");
        roofOn(box, looks.paint("coop roof", "#4d4a44"));
        break;
      case "building":
        made.push(placeBuilding(scene, box, buildings[box.model!.kind], looks, node));
        break;
    }
  }
  // Her yard's gate: pickets and rails on its hidden panel, so they swing with its body.
  const { width, height } = GATE.size;
  made.push(...createFence(scene, looks, { name: "gate", kind: "fence", x0: -width / 2, x1: width / 2, y0: -height / 2, y1: height / 2, z0: -0.02, z1: 0.02 }, picket, world.gate));
  return {
    dispose() {
      for (const m of made) m.dispose();
      node.dispose();
    },
  };
}
