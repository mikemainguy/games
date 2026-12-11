import { assertDeterministic, createHeadlessScene, poseOf, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { type Level, cellCenter } from "../src/sim/level";
import { LEVELS } from "../src/sim/levels";
import { FALL_PENALTY_TICKS } from "../src/sim/rules";
import { type Phase, createWorld } from "../src/sim/world";
import { type Player, collector, idle, rollOff, tiltCollector } from "./bots";

const [STEPS, , SUMMIT] = LEVELS as [Level, Level, Level];

async function play(level: Level, player: Player, ticks = 60 * 120) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { level });
  const events: string[] = [];
  world.events.on("started", ({ tick }) => events.push(`started@${tick}`));
  world.events.on("fell", ({ tick }) => events.push(`fell@${tick}`));
  world.events.on("won", ({ timeTicks }) => events.push(`won in ${timeTicks}`));
  const start = poseOf([world.ball]);
  let ran = 0;
  runTicks(ticks, (tick) => {
    if (world.phase === "won") return;
    ran++;
    world.step(tick, player(tick, world));
  });
  const result = {
    phase: world.phase as Phase,
    events,
    coinsLeft: world.coinsLeft,
    timeTicks: world.timeTicks,
    falls: world.falls,
    ran,
    start,
    end: poseOf([world.ball]),
    coins: world.coins.map((c) => c.mesh.position.asArray()),
  };
  world.dispose();
  expect(scene.meshes).toHaveLength(0);
  dispose();
  return result;
}

describe("Rolly", () => {
  it.each(LEVELS.map((level) => [level.name, level] as const))("%s is won by collecting every coin", async (_name, level) => {
    const result = await play(level, collector(level));
    expect(result.coinsLeft, JSON.stringify(result.events)).toBe(0);
    expect(result.phase).toBe("won");
    expect(result.events.at(-1)).toBe(`won in ${result.timeTicks}`);
  });

  it.each(LEVELS.map((level) => [level.name, level] as const))("%s can be won by tilting alone", async (_name, level) => {
    const result = await play(level, tiltCollector(level));
    expect(result.coinsLeft, JSON.stringify(result.events)).toBe(0);
    expect(result.phase).toBe("won");
  });

  it("rolls the ball downhill when the phone tilts, and starts the clock", async () => {
    const result = await play(STEPS, () => ({ x: 0, z: 0, jump: false, tilt: { x: 0.5, z: 0 } }), 30);
    // A rolling ball accelerates at 5/7 of g·sin θ: about 0.44 units in half a second at 30°.
    expect(result.end[0]!.position[0]! - result.start[0]!.position[0]!).toBeGreaterThan(0.35);
    expect(result.phase).toBe("playing");
  });

  it("stops once won: the ball freezes and the clock and events stop", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { level: STEPS });
    const player = collector(STEPS);
    let tick = 0;
    while (world.phase !== "won" && tick < 60 * 60) world.step(tick, player(tick++, world));
    expect(world.phase).toBe("won");
    const time = world.timeTicks;
    const at = poseOf([world.ball]);
    const events: string[] = [];
    world.events.on("coin", () => events.push("coin"));
    world.events.on("fell", () => events.push("fell"));
    runTicks(120, (t) => world.step(tick + t, { x: 1, z: 1, jump: true }));
    expect(world.timeTicks).toBe(time);
    expect(poseOf([world.ball])).toEqual(at);
    expect(events).toEqual([]);
    world.dispose();
    dispose();
  });

  it("respawns a ball that rolls off, with the time penalty, and never ends the run", async () => {
    const result = await play(SUMMIT, rollOff(), 300);
    expect(result.phase).toBe("playing");
    expect(result.falls).toBeGreaterThanOrEqual(1);
    expect(result.timeTicks).toBe(result.ran + result.falls * FALL_PENALTY_TICKS);
    expect(result.coinsLeft).toBe(SUMMIT.coins.length);
  });

  it("respawns on the last block the ball stood on, at rest", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { level: SUMMIT });
    const start = cellCenter(SUMMIT, SUMMIT.start);
    let fellAt = -1;
    world.events.on("fell", ({ tick }) => {
      fellAt = tick;
    });
    runTicks(300, (tick) => {
      world.step(tick, fellAt >= 0 ? IDLE : { x: 0, z: -1, jump: false });
    });
    expect(fellAt).toBeGreaterThan(0);
    expect(world.ball.position.x).toBeCloseTo(start.x, 1);
    expect(world.ball.position.z).toBeCloseTo(start.z, 1);
    expect(world.ball.position.y).toBeCloseTo(SUMMIT.start.height + 0.4, 1);
    world.dispose();
    dispose();
  });

  it("keeps the clock stopped until the first input", async () => {
    const result = await play(STEPS, idle(), 120);
    expect(result.phase).toBe("ready");
    expect(result.timeTicks).toBe(0);
    expect(result.end[0]!.position[0]).toBeCloseTo(result.start[0]!.position[0]!, 5);
  });

  it("places each level's coins where its layout says, the same every time", async () => {
    const a = await play(SUMMIT, idle(), 1);
    const b = await play(SUMMIT, idle(), 1);
    expect(a.coins).toHaveLength(SUMMIT.coins.length);
    expect(a.coins).toEqual(b.coins);
    expect((await play(STEPS, idle(), 1)).coins).not.toEqual(a.coins);
  });

  it("is deterministic", async () => {
    // Nothing is random (dec-egqw12v); the "seed" picks the level, which must change the run.
    await assertDeterministic(
      async (seed) => {
        const level = LEVELS[seed]!;
        const result = await play(level, collector(level), 600);
        expect(result.end).not.toEqual(result.start);
        return result;
      },
      { seed: 2, otherSeed: 1 },
    );
  });
});
