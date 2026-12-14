import { AssetContainer, Color3, type MultiMaterial, type PBRMaterial, TransformNode } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { KINDS } from "../src/sim/traffic";
import { CARGO, createVehicleSources, fileFor } from "../src/view/vehicleModels";
import { fakeVehicle } from "./fakeVehicle";

describe("vehicles from the user's files", () => {
  it("merges a file's parts into one mesh, fits it to the sim's length, and paints its bodywork", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const source = createVehicleSources(scene, new TransformNode("traffic", scene));
    const truck = source(fakeVehicle(scene, ["palette", "paint", "cargo"]), "truck", "#2f5d8c")!;
    const box = truck.getBoundingInfo().boundingBox;
    expect(box.maximum.z - box.minimum.z).toBeCloseTo(KINDS.truck.length);
    expect(truck.isVisible).toBe(false);
    const subs = (truck.material as MultiMaterial).subMaterials as PBRMaterial[];
    expect(subs.map((m) => m.name.split(" ").pop())).toEqual(["palette", "paint", "cargo"]);
    expect(subs[1]!.albedoColor.equalsWithEpsilon(Color3.FromHexString("#2f5d8c").toLinearSpace())).toBe(true);
    expect(subs[2]!.albedoColor.equalsWithEpsilon(Color3.FromHexString(CARGO).toLinearSpace())).toBe(true);
    const file = fakeVehicle(scene);
    expect(source(file, "car", "#b23a32")).toBe(source(file, "car", "#b23a32")); // one source per file and paint
    expect(source(file, "car", "#2f5d8c")).not.toBe(source(file, "car", "#b23a32"));
    expect(source(new AssetContainer(scene), "car", "#b23a32")).toBeUndefined();
    dispose();
  });

  it("alternates cars between the two files, using either alone, and the others by kind", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const [car1, car2, tractor] = [new AssetContainer(scene), new AssetContainer(scene), new AssetContainer(scene)];
    expect(fileFor({ car1, car2 }, "car", 0)).toBe(car1);
    expect(fileFor({ car1, car2 }, "car", 1)).toBe(car2);
    expect(fileFor({ car2 }, "car", 0)).toBe(car2);
    expect(fileFor({ car1 }, "car", 1)).toBe(car1);
    expect(fileFor({ tractor }, "tractor", 3)).toBe(tractor);
    expect(fileFor({}, "truck", 3)).toBeUndefined();
    dispose();
  });
});
