import { FreeCamera, MeshBuilder, PhysicsAggregate, PhysicsShapeType, Quaternion, TransformNode, Vector3 } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createTumble } from "../src/sim/tumble";
import type { AnimalModel } from "../src/view/animalModel";
import { RECOVER_MS, createRagdollPose, localFor, turnSince } from "../src/view/ragdollPose";

const close = (a: Quaternion, b: Quaternion) => Math.abs(Quaternion.Dot(a, b)) > 0.999;

describe("her skeleton as a ragdoll", () => {
  it("turns a bone as its part has turned, under its parent", () => {
    const quarter = Quaternion.RotationAxis(Vector3.Up(), Math.PI / 2);
    expect(close(turnSince(quarter, Quaternion.Identity()), quarter)).toBe(true);
    expect(close(turnSince(quarter, quarter), Quaternion.Identity())).toBe(true);
    expect(close(localFor(quarter, quarter), Quaternion.Identity())).toBe(true);
  });

  it("puts her root on her rolling body and her wings on their parts (left on left), then blends back to her clips", async () => {
    const { scene, dispose } = await createHeadlessScene();
    new FreeCamera("camera", new Vector3(0, 1, -5), scene);
    // A skeleton like hers, facing +z: a pelvis with a wing each side (+x is her left in the sim's layout).
    const root = new TransformNode("mabel", scene);
    const pelvis = new TransformNode("mabel-pelvis", scene);
    pelvis.parent = root;
    pelvis.position.y = 0.25;
    const wing = (side: "L" | "R", x: number) => {
      const n = new TransformNode(`mabel-CHICKEN_-${side}-UpperArm`, scene);
      n.parent = pelvis;
      n.position.set(x, 0.05, 0);
      n.rotationQuaternion = Quaternion.Identity();
      return n;
    };
    const [left, right] = [wing("L", 0.1), wing("R", -0.1)];
    const model = { root, meshes: [], bone: (n: string) => scene.getTransformNodeByName(`mabel-${n}`) ?? undefined } as unknown as AnimalModel;
    const ball = MeshBuilder.CreateSphere("hen", { diameter: 0.5 }, scene);
    ball.position.set(0, 0.25, 0);
    ball.rotationQuaternion = Quaternion.Identity();
    const body = new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 2 }, scene).body;
    const tumble = createTumble(scene, body, ball.position.clone(), Quaternion.Identity());
    const pose = createRagdollPose(scene, model);

    pose.follow(tumble, ball, 16);
    expect(pose.active).toBe(true);
    // She's rolled over onto her side, and her left wing's part has swung up.
    const roll = Quaternion.RotationAxis(new Vector3(0, 0, 1), Math.PI / 2);
    ball.position.set(1, 0.25, 0);
    ball.rotationQuaternion = roll;
    const swing = Quaternion.RotationAxis(new Vector3(0, 0, 1), 1);
    tumble.limbs.wingL.rotationQuaternion = swing;
    scene.render();
    const feet = new Vector3(0, -0.25, 0).applyRotationQuaternion(roll).add(ball.position); // her feet swing round with her body
    expect(Vector3.Distance(root.position, feet)).toBeLessThan(1e-4);
    expect(close(root.rotationQuaternion!, roll)).toBe(true);
    const leftWorld = new Quaternion();
    left.computeWorldMatrix(true).decompose(undefined, leftWorld);
    expect(close(leftWorld, swing)).toBe(true); // her left wing went with the left part
    const rightWorld = new Quaternion();
    right.computeWorldMatrix(true).decompose(undefined, rightWorld);
    expect(close(rightWorld, Quaternion.Identity())).toBe(true); // the right one's part hadn't moved

    // Up again: from how she lay, back to her clips (here, upright and unturned) over RECOVER_MS.
    pose.follow(undefined, ball, 16);
    left.rotationQuaternion = Quaternion.Identity(); // what her clip would give it
    scene.render();
    expect(close(left.rotationQuaternion, Quaternion.Identity())).toBe(false); // still mostly as she lay
    for (let ms = 0; ms <= RECOVER_MS; ms += 50) {
      left.rotationQuaternion = Quaternion.Identity();
      pose.follow(undefined, ball, 50);
      scene.render();
    }
    expect(pose.active).toBe(false);
    expect(root.rotationQuaternion).toBeNull(); // her yaw turns her again
    tumble.dispose();
    pose.dispose();
    dispose();
  });
});
