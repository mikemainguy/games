import { AssetContainer, Color3, Matrix, type MultiMaterial, type PBRMaterial, TransformNode, Vector3 } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { KINDS, type Vehicle } from "../src/sim/traffic";
import { CARGO, createVehicleShapes, createVehicleSources, fileFor } from "../src/view/vehicleModels";
import { rolled } from "../src/view/vehicles";
import { fakeVehicle } from "./fakeVehicle";

const fakeCar = (id: number): Vehicle => ({ id, lane: 0, kind: "car", t: 0, v: 0, attentive: true, honked: false, paint: 0 });

describe("vehicles from the user's files", () => {
  it("merges a file's parts into one mesh, fits it to the sim's length, and paints its bodywork", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const source = createVehicleSources(scene, new TransformNode("traffic", scene));
    const { body: truck, wheels } = source(fakeVehicle(scene, ["palette", "paint", "cargo"]), "truck", "#2f5d8c")!;
    const box = truck.getBoundingInfo().boundingBox;
    const fit = KINDS.truck.length / 5;
    expect(box.maximum.z - box.minimum.z).toBeCloseTo(KINDS.truck.length);
    expect(truck.isVisible).toBe(false);
    // the wheel pivots on its axle, which the mirrored root puts at -z
    expect(wheels).toHaveLength(1);
    expect(wheels[0]!.at.x).toBeCloseTo(fit);
    expect(wheels[0]!.at.y).toBeCloseTo(0.4 * fit);
    expect(wheels[0]!.at.z).toBeCloseTo(-1.5 * fit);
    expect(wheels[0]!.radius).toBeCloseTo(0.4 * fit, 1);
    expect(wheels[0]!.mesh.getBoundingInfo().boundingBox.center.length()).toBeCloseTo(0);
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

  it("leaves a file's collision shell out of what's drawn, and hands it to the sim fitted as the body is", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const file = fakeVehicle(scene, ["palette", "paint"], true);
    const { body } = createVehicleSources(scene, new TransformNode("traffic", scene))(file, "car", "#b23a32")!;
    const drawn = body.getBoundingInfo().boundingBox;
    expect(drawn.maximum.z - drawn.minimum.z).toBeCloseTo(KINDS.car.length); // the 6 m shell didn't stretch it
    expect(body.getTotalIndices()).toBe(2 * 36); // its two parts, each once
    const shapeOf = createVehicleShapes({ car1: file, truck: fakeVehicle(scene) });
    const shape = shapeOf(fakeCar(0))!;
    const zs = Array.from(shape.positions).filter((_, i) => i % 3 === 2);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo((6 * KINDS.car.length) / 5); // fitted with the body's scale
    expect(Math.max(...Array.from(shape.positions).filter((_, i) => i % 3 === 1))).toBeCloseTo((1.5 * KINDS.car.length) / 5);
    expect(shape.indices.length).toBe(36);
    expect(shapeOf(fakeCar(2))).toBe(shape); // one per file
    expect(shapeOf({ ...fakeCar(1), kind: "truck" })).toBeUndefined(); // a file without a shell
    expect(shapeOf({ ...fakeCar(1), kind: "tractor" })).toBeUndefined(); // no file
    dispose();
  });

  it("rolls a wheel forwards: a turn about +x brings its top forwards (+z), once round per circumference", () => {
    const top = Vector3.TransformCoordinates(new Vector3(0, 1, 0), Matrix.RotationX(rolled(0.1, 1)));
    expect(top.z).toBeGreaterThan(0);
    expect(rolled(2 * Math.PI * 0.5, 0.5)).toBeCloseTo(0);
    expect(rolled(Math.PI * 0.5, 0.5)).toBeCloseTo(Math.PI);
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
