import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { mailRoom } from "../src/sim/rooms/mail";

describe("the Mail Room's mechanism", () => {
  it("holds the door shut, with the pan up, until the pan outweighs it", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const room = mailRoom(scene, 1);
    runTicks(240, () => physics.step());
    const door = room.sliders[0]!;
    const pan = room.beams[0]!.trays[0]!.mesh;
    expect(door.travel).toBeLessThan(0.05);
    const panUp = pan.position.y;
    expect(panUp).toBeGreaterThan(1.3);

    // Three sacks into the pan.
    for (const [i, sack] of room.loads.slice(0, 3).entries()) {
      sack.node.position.set(pan.position.x - 0.45 + i * 0.45, pan.position.y + 0.28, pan.position.z);
      sack.body.disablePreStep = false;
    }
    physics.step();
    for (const sack of room.loads) sack.body.disablePreStep = true;
    runTicks(300, () => physics.step());
    expect(door.travel).toBeGreaterThan(0.8);
    expect(pan.position.y).toBeLessThan(panUp - 0.8);
    room.dispose();
    dispose();
  });
});
