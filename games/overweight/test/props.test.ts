import { AssetContainer, type NullEngine, PBRMaterial, MeshBuilder, type Scene, TransformNode } from "@babylonjs/core";
import { allowRawCubeTextures } from "@g/materials/testing";
import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { createWorld } from "../src/sim/world";
import { createView } from "../src/view/view";
import { liftSolver } from "./liftPlay.test";

/** A stand-in for props.glb: its glTF root, and each prop a root under it with a part in a Prop_<look> material. */
function fakePropsGlb(scene: Scene, names = ["Lantern", "Bell", "Clock"]) {
  const top = new TransformNode("__root__", scene);
  const container = new AssetContainer(scene);
  container.transformNodes.push(top);
  for (const name of names) {
    const root = new TransformNode(`Prop_${name}`, scene);
    root.parent = top;
    const part = MeshBuilder.CreateBox(`${name}_Part`, { size: 0.2 }, scene);
    part.parent = root;
    part.material = new PBRMaterial(name === "Lantern" ? "Prop_iron" : "Prop_brass", scene);
    container.transformNodes.push(root);
    container.meshes.push(part);
    container.materials.push(part.material);
  }
  container.removeAllFromScene();
  return container;
}

const dressed = async (room: "lift" | "weigh", names?: string[]) => {
  const headless = await createHeadlessScene();
  allowRawCubeTextures(headless.engine as NullEngine);
  const view = createView(headless.scene, { look: "workshop", props: fakePropsGlb(headless.scene, names), textureSize: 8, shadows: false, post: false });
  const world = createWorld(headless.scene, headless.physics, { seed: 1, room });
  view.watch(world);
  return { ...headless, view, world };
};

describe("the workshop's props (props.glb)", () => {
  it("hangs the lift's lanterns and the clock's case from the file, each repainted in the workshop's materials", async () => {
    const { scene, world, dispose } = await dressed("lift");
    const lanterns = scene.meshes.filter((m) => m.name.endsWith("Lantern_Part"));
    expect(lanterns).toHaveLength(2);
    expect(lanterns[0]!.material?.name).toBe("workshop iron");
    expect(scene.getMeshByName("lantern glass")).toBeNull(); // not the code-built one
    expect(scene.getMeshByName("clock house")?.isVisible).toBe(false);
    expect(scene.meshes.some((m) => m.name.endsWith("Clock_Part") && m.isEnabled())).toBe(true);
    expect(scene.getMeshByName("clock roof")).toBeNull();
    // Each copy keeps only its own prop.
    expect(scene.meshes.filter((m) => m.name.endsWith("Bell_Part"))).toHaveLength(0);
    // Clear the lift: its lanterns go with it (the next room has a clock and its own copies).
    const player = liftSolver();
    runTicks(2700, (t) => world.room.id === "lift" && world.step(t, player(world)));
    expect(world.room.id).toBe("wrapping");
    expect(scene.meshes.filter((m) => m.name.endsWith("Lantern_Part"))).toHaveLength(0);
    world.dispose();
    dispose();
  });

  it("rings the Weigh Station's bell from the file, and falls back to code-built props the file doesn't have", async () => {
    const { scene, world, view, dispose } = await dressed("weigh", ["Bell"]);
    runTicks(10, (t) => world.step(t, IDLE));
    view.frame(world, 0);
    expect(scene.getMeshByName("bell")?.isVisible).toBe(false);
    expect(scene.meshes.some((m) => m.name.endsWith("Bell_Part") && m.isEnabled())).toBe(true);
    expect(scene.getMeshByName("clock roof")).toBeTruthy(); // no clock in this file: the code-built roof
    world.dispose();
    dispose();
  });
});
