import { type InstancedMesh, type Mesh, MeshBuilder, type Scene, type StandardMaterial, TransformNode } from "@babylonjs/core";
import { CROSSWALK, ELM_LANE, MILL_ROAD, ROAD_END, STOP_GAP } from "../sim/layout";
import type { Light, Signal } from "../sim/signal";
import type { Looks } from "./looks";

/** Lamps unlit: a dull glass of their colour. */
const LAMPS: Record<Light, [string, string]> = { red: ["#ff3b2f", "#3a1512"], yellow: ["#ffbf2f", "#3a2d10"], green: ["#3dff7a", "#11331c"] };

export interface Streets {
  /** Per frame: the signal heads show the sim's light, the walk signs its walk. */
  update(signal: Signal): void;
  dispose(): void;
}

/** The two roads with their markings, Mill Road's crosswalk and stop lines, and the signal on its poles. */
export function createStreets(scene: Scene, looks: Looks): Streets {
  const node = new TransformNode("streets", scene);
  const made: (Mesh | InstancedMesh)[] = [];
  const mesh = <T extends Mesh | InstancedMesh>(m: T, x: number, y: number, z: number) => {
    m.parent = node;
    m.position.set(x, y, z);
    made.push(m);
    return m;
  };
  const strip = (name: string, w: number, d: number, x: number, z: number, hex: string) => {
    const m = mesh(MeshBuilder.CreateGround(name, { width: w, height: d }, scene), x, 0.012, z);
    m.material = looks.paint("marking", hex, 0.7);
    return m;
  };

  for (const road of [MILL_ROAD, ELM_LANE]) {
    const surface = mesh(MeshBuilder.CreateGround(road.name, { width: ROAD_END * 2, height: road.z1 - road.z0 }, scene), 0, 0.005, (road.z0 + road.z1) / 2);
    surface.material = looks.asphalt;
    surface.receiveShadows = true;
  }
  // Mill Road: a double yellow line, and edge lines. Elm Lane: a dashed white line.
  const mid = (MILL_ROAD.z0 + MILL_ROAD.z1) / 2;
  for (const dz of [-0.1, 0.1]) strip("centre line", ROAD_END * 2, 0.1, 0, mid + dz, "#e2b93b");
  for (const z of [MILL_ROAD.z0 + 0.25, MILL_ROAD.z1 - 0.25]) strip("edge line", ROAD_END * 2, 0.12, 0, z, "#e8e8e2");
  const dash = strip("dash", 3, 0.12, 0, (ELM_LANE.z0 + ELM_LANE.z1) / 2, "#e8e8e2");
  for (let x = -ROAD_END + 3; x < ROAD_END; x += 9) mesh(dash.createInstance("dash"), x, 0.012, dash.position.z);

  // The crosswalk's stripes run with the traffic; the stop lines are 2 m short of it.
  const stripe = strip("stripe", CROSSWALK.x1 - CROSSWALK.x0, 0.45, 0, MILL_ROAD.z0 + 0.6, "#eeeeea");
  for (let z = MILL_ROAD.z0 + 1.6; z < MILL_ROAD.z1 - 0.3; z += 1) mesh(stripe.createInstance("stripe"), 0, 0.012, z);
  strip("stop line", 0.35, mid - MILL_ROAD.z0, CROSSWALK.x0 - STOP_GAP - 0.2, (MILL_ROAD.z0 + mid) / 2, "#eeeeea");
  strip("stop line", 0.35, MILL_ROAD.z1 - mid, CROSSWALK.x1 + STOP_GAP + 0.2, (mid + MILL_ROAD.z1) / 2, "#eeeeea");

  // Two poles: each holds the head its approaching cars see, and a walk sign facing across the road.
  const heads: { lamp: Light; on: StandardMaterial; off: StandardMaterial; mesh: Mesh }[] = [];
  const walks: { on: StandardMaterial; off: StandardMaterial; dim: StandardMaterial; mesh: Mesh }[] = [];
  const steel = looks.paint("pole", "#4b5157", 0.5);
  for (const [x, z, faceX, faceZ] of [[CROSSWALK.x0 - 0.6, MILL_ROAD.z0 - 0.7, -1, 1], [CROSSWALK.x1 + 0.6, MILL_ROAD.z1 + 0.7, 1, -1]] as const) {
    const pole = mesh(MeshBuilder.CreateCylinder("signal pole", { diameter: 0.14, height: 3.4 }, scene), x, 1.7, z);
    pole.material = steel;
    const box = mesh(MeshBuilder.CreateBox("signal head", { width: 0.3, height: 0.95, depth: 0.3 }, scene), x, 3.0, z);
    box.material = steel;
    (["red", "yellow", "green"] as const).forEach((lamp, i) => {
      const [on, off] = LAMPS[lamp];
      const m = mesh(MeshBuilder.CreateSphere(`${lamp} lamp`, { diameter: 0.2, segments: 8 }, scene), x + faceX * 0.16, 3.3 - i * 0.3, z);
      heads.push({ lamp, on: looks.glow(`${lamp} on`, on), off: looks.glow(`${lamp} off`, off), mesh: m });
    });
    const sign = mesh(MeshBuilder.CreateBox("walk sign", { width: 0.34, height: 0.34, depth: 0.08 }, scene), x, 2.2, z + faceZ * 0.12);
    walks.push({ on: looks.glow("walk on", "#f4f4ff"), off: looks.glow("walk off", "#ff7a1f"), dim: looks.glow("walk dim", "#3a2410"), mesh: sign });
  }

  const streets: Streets = {
    update(signal) {
      for (const h of heads) h.mesh.material = h.lamp === signal.light ? h.on : h.off;
      // The don't-walk hand flashes in the seconds after the walk ends, before the cars' green.
      const blink = !signal.walk && signal.light === "red" && Math.floor(signal.remaining / 15) % 2 === 0;
      for (const w of walks) w.mesh.material = signal.walk ? w.on : blink ? w.dim : w.off;
    },
    dispose() {
      for (const m of made) m.dispose();
      node.dispose();
    },
  };
  return streets;
}
