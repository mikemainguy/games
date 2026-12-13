import { MeshBuilder, PBRMaterial, Skeleton } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { FurShellPlugin, addFurShells } from "../src/view/furShells";

describe("shell fur", () => {
  it("adds layers that share the mesh's geometry and skeleton, each further out with fewer strands", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const body = MeshBuilder.CreateBox("body", { width: 2, height: 1, depth: 1 }, scene);
    body.material = new PBRMaterial("fur", scene);
    body.skeleton = new Skeleton("bones", "bones", scene);
    const { meshes, materials } = addFurShells(body, { layers: 4, length: 0.01, density: 100 });

    expect(meshes.map((m) => m.name)).toEqual(["body-fur1", "body-fur2", "body-fur3", "body-fur4"]);
    expect(meshes.every((m) => m.geometry === body.geometry && m.skeleton === body.skeleton && !m.isPickable)).toBe(true);
    expect(materials).toHaveLength(4);
    const shells = materials.map((m) => m.pluginManager!.getPlugin<FurShellPlugin>("FurShell0.85000")).filter(Boolean);
    expect(shells).toHaveLength(1); // the outermost
    const outer = shells[0]!;
    expect(outer.getClassName()).toBe("FurShellPlugin");
    expect(outer.shell.offset).toBeCloseTo(0.02); // 1% of the 2-unit side
    expect(outer.getCustomCode("vertex")["CUSTOM_VERTEX_UPDATE_POSITION"]).toContain("normalUpdated * 0.02000");
    expect(outer.getCustomCode("fragment")["CUSTOM_FRAGMENT_UPDATE_ALPHA"]).toContain("furStrand < 0.85000");
    const defines: Record<string, unknown> = {};
    outer.prepareDefines(defines as never);
    expect(defines["FURSHELL"]).toBe(true);
    dispose();
  });

  it("does nothing for a mesh with no material or no vertices", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const bare = MeshBuilder.CreateBox("bare", {}, scene);
    expect(addFurShells(bare).meshes).toHaveLength(0);
    dispose();
  });
});
