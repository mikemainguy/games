import { Color3, type Mesh, MeshBuilder, NullEngine, PBRMaterial, Scene, VertexBuffer } from "@babylonjs/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { ROOMS } from "../src/sim/rooms";
import { createWorld } from "../src/sim/world";
import { createView } from "../src/view/view";
import { lightWorkshop } from "../src/view/workshop/light";
import { createWorkshopLooks } from "../src/view/workshop/looks";
import { metreUvs } from "../src/view/workshop/uv";
import { liftSolver } from "./liftPlay.test";

const workshop = async (room: (typeof ROOMS)[number]["id"], shadows = false) => {
  const headless = await createHeadlessScene();
  allowRawCubeTextures(headless.engine as NullEngine);
  const view = createView(headless.scene, { look: "workshop", textureSize: 8, shadows, post: false });
  const world = createWorld(headless.scene, headless.physics, { seed: 1, room });
  view.watch(world);
  return { ...headless, view, world };
};

describe("the workshop look (?look=new)", () => {
  it("paints the Chimney Lift in textured PBR, and shapes its crates, ropes and walls", async () => {
    const { scene, view, world, dispose } = await workshop("lift");
    view.frame(world, 0);
    const floor = scene.getMeshByName("floor")!;
    expect(floor.material).toBeInstanceOf(PBRMaterial);
    expect((floor.material as PBRMaterial).albedoTexture).toBeTruthy();
    expect(scene.getMeshByName("side wall")?.material?.name).toBe("workshop wall");
    // Every crate's box is hidden behind planks in a frame of battens, and keeps its weight stencil's parent.
    const crates = world.room.loads.filter((l) => l.kind === "crate");
    expect(crates.length).toBeGreaterThan(3);
    for (const c of crates) {
      expect(c.look.isVisible).toBe(false);
      expect(c.look.getChildMeshes().map((m) => m.name)).toEqual(expect.arrayContaining([`${c.look.name} planks`, `${c.look.name} frame`]));
    }
    // Twine tubes instead of lines, a brick chimney, a window and two lanterns.
    expect(scene.meshes.filter((m) => m.name.startsWith("rope")).every((m) => m.getClassName() === "Mesh")).toBe(true);
    expect(scene.getMeshByName("lift chimney")?.material?.name).toBe("workshop brick");
    expect(scene.getMeshByName("window night")).toBeTruthy();
    expect(scene.lights.filter((l) => l.name === "lantern light")).toHaveLength(2);
    expect(scene.getMeshByName("clock roof")).toBeTruthy();
    expect(scene.getMeshByName("door knob")).toBeTruthy();
    world.dispose();
    dispose();
  });

  it("dresses every room, and clears a room's dressing when the next starts", async () => {
    for (const { id } of ROOMS) {
      const { scene, view, world, dispose } = await workshop(id);
      view.frame(world, 0);
      expect(scene.getMeshByName("table cloth")).toBeTruthy();
      expect(scene.meshes.filter((m) => m.name === "wainscot").length).toBeGreaterThan(2);
      for (const load of world.room.loads.filter((l) => l.kind === "present" || l.kind === "sack" || l.kind === "stick")) {
        expect(load.look.getChildMeshes().length).toBeGreaterThan(0);
      }
      world.dispose();
      dispose();
    }
    // Clear the lift, and its lanterns and chimney go with it.
    const { scene, world, dispose } = await workshop("lift");
    const player = liftSolver();
    runTicks(2700, (t) => world.room.id === "lift" && world.step(t, player(world)));
    expect(world.room.id).toBe("wrapping");
    expect(scene.lights.filter((l) => l.name === "lantern light")).toHaveLength(0);
    expect(scene.getMeshByName("lift chimney")).toBeNull();
    expect(scene.getMeshByName("chimney breast")?.material?.name).toBe("workshop brick"); // the fireplace's, in the Wrapping Room
    expect(scene.meshes.filter((m) => m.name === "table cloth")).toHaveLength(1);
    world.dispose();
    dispose();
  });

  it("casts the lamp's shadows from everything but what lies flat or glows", async () => {
    const { scene, view, world, dispose } = await workshop("lift", true);
    runTicks(30, (t) => world.step(t, IDLE));
    view.frame(world, 1);
    const lamp = scene.getLightByName("lamp")!;
    const map = lamp.getShadowGenerator()!.getShadowMap()!;
    const casts = (name: string) => map.renderListPredicate!(scene.getMeshByName(name) as Mesh);
    expect(casts("chimney beam")).toBe(true);
    expect(casts("table cloth")).toBe(false);
    expect(casts("window night")).toBe(false);
    expect(scene.getMeshByName("floor")?.receiveShadows).toBe(true);
    world.dispose();
    dispose();
  });

  it("makes each look once, with glowing parts unlit, and an unknown name in the colour it asks for", () => {
    const engine = allowRawCubeTextures(new NullEngine());
    const scene = new Scene(engine);
    const paint = createWorkshopLooks(scene, { textureSize: 8, environment: false });
    const sign = paint("exit sign", Color3.Black()) as PBRMaterial;
    expect(sign.unlit).toBe(true);
    expect(paint("exit sign", Color3.Black())).toBe(sign);
    const odd = paint("odd thing", new Color3(1, 0, 0), 0.5) as PBRMaterial;
    expect(odd.alpha).toBe(0.5);
    expect(odd.albedoColor.r).toBeGreaterThan(0.9);
    expect(scene.environmentTexture).toBeNull();
    const camera = createView(scene).camera;
    for (const l of [...scene.lights]) l.dispose();
    lightWorkshop(scene, camera, { shadows: false, post: false }).dispose();
    expect(scene.lights).toHaveLength(0);
    engine.dispose();
  });

  it("maps a box's UVs to metres, so a texture tiles the same on a big wall as a small one", () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const big = MeshBuilder.CreateBox("box", { size: 4 }, scene);
    metreUvs(big, 2);
    const uvs = big.getVerticesData(VertexBuffer.UVKind)!;
    expect(Math.max(...uvs) - Math.min(...uvs)).toBeCloseTo(2); // 4 m at 2 m a repeat
    engine.dispose();
  });
});
