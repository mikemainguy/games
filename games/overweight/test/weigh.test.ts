import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { weighVerdict } from "../src/sim/rules";
import { WEIGH, weighRoom } from "../src/sim/rooms/weigh";

/** Puts the presents of these weights (lbs) on the sleigh's pallet, lets the scale settle, reads it. */
async function reading(weights: number[]) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const room = weighRoom(scene, 1);
  runTicks(120, () => physics.step());
  const pallet = room.beams[0]!.trays[1]!.mesh.position;
  weights.forEach((lbs, i) => {
    const present = room.loads.find((l) => l.name === `present ${lbs} lbs`)!;
    present.node.position.set(pallet.x - 0.45 + (i % 3) * 0.45, pallet.y + 0.3 + Math.floor(i / 3) * 0.45, pallet.z);
    present.body.disablePreStep = false;
  });
  physics.step();
  for (const l of room.loads) l.body.disablePreStep = true;
  runTicks(480, () => physics.step());
  const { angle } = room.beams[0]!;
  room.dispose();
  dispose();
  return angle;
}

describe("the weigh station's scale", () => {
  it("settles in the green within 8 s for the allowance exactly, and off it 2 lbs either side", async () => {
    const verdict = async (lbs: number[]) => weighVerdict(await reading(lbs), 0, WEIGH.band);
    expect(WEIGH.targetLbs).toBe(52);
    expect(await verdict([12, 18, 22])).toBe("right"); // 52
    expect(await verdict([6, 12, 16, 18])).toBe("right"); // 52, the other way
    expect(await verdict([6, 10, 16, 18])).toBe("light"); // 50
    expect(await verdict([6, 10, 16, 22])).toBe("heavy"); // 54
    expect(await verdict([])).toBe("light");
    expect(await verdict([16, 18, 22])).toBe("heavy"); // 56
  });
});
