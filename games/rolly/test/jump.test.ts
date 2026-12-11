import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { cellAt, parseLevel } from "../src/sim/level";
import { createWorld } from "../src/sim/world";

/**
 * A row of blocks, west to east: the ball starts on the first and pushes east. The
 * coin sits on a far, unreachable 9-tier block, so the run never ends.
 */
async function pushEast(layout: string, jump: (tick: number) => boolean) {
  const level = parseLevel("jump", [`${layout}..9`], { col: 0, row: 0 });
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { level, coinCells: [level.cells.at(-1)!] });
  let highest = 0;
  runTicks(300, (tick) => {
    expect(world.phase).not.toBe("won");
    world.step(tick, { x: 1, z: 0, jump: jump(tick) });
    const cell = cellAt(level, world.ball.position.x, world.ball.position.z);
    if (cell && world.ball.position.y > cell.height) highest = Math.max(highest, cell.height);
  });
  world.dispose();
  dispose();
  return highest;
}

/** Presses jump for 5 ticks every 30, like a player tapping Space. */
const tapping = (tick: number) => tick % 30 < 5;

describe("jumping", () => {
  it("climbs one tier", async () => {
    expect(await pushEast("011", tapping)).toBe(1);
  });

  it("can't climb a tier by rolling", async () => {
    expect(await pushEast("011", () => false)).toBe(0);
  });

  it("can't climb two tiers in one jump", async () => {
    expect(await pushEast("022", tapping)).toBe(0);
  });

  it("jumps on the press, not while held", async () => {
    expect(await pushEast("011", () => true)).toBe(0);
  });
});
