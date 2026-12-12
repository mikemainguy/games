import { assertDeterministic, createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { MEMORY_IDS } from "../src/sim/layout";
import { horizontalDistance } from "../src/sim/rules";
import { createWorld } from "../src/sim/world";
import { befriendAll, idle, runLaps, visitMemories, wholeJourney } from "./bots";
import { play } from "./play";

describe("For Punch", () => {
  it.each([1, 2, 3, 4])("is a journey from alone to the whole troop, ending with the lantern let go (seed %i)", async (seed) => {
    const { phase, events, friends } = await play(seed, wholeJourney(), { until: (w) => w.phase === "released" });
    expect(phase).toBe("released");
    expect(friends).toBe(6);
    expect(events[0]).toBe("started@0");
    expect(events.find((e) => e.startsWith("approached"))).toMatch(/:first$/); // the first reaching out is marked
    expect(events.filter((e) => e.endsWith(":first"))).toHaveLength(1);
    expect(events.filter((e) => e.startsWith("befriended"))).toHaveLength(6);
    expect(events.slice(-2)).toEqual(["won", "released"]);
  });

  it("has no way to fail: wandering for a long time ends nothing and takes nothing away", async () => {
    const { phase, events, trust } = await play(1, runLaps(), { ticks: 6000 });
    expect(phase).toBe("playing");
    expect(events.some((e) => e === "won" || e === "released")).toBe(false);
    expect(trust.every((t) => t === 0)).toBe(true);
  });

  it("finds every memory spot, each once, mountain top included", async () => {
    const { events } = await play(2, visitMemories(), { ticks: 6000, until: (w) => w.remembered.size === MEMORY_IDS.length });
    expect(events.filter((e) => e.startsWith("remembered")).sort()).toEqual(MEMORY_IDS.map((id) => `remembered:${id}`).sort());
  });

  it("doesn't start the day, or move anyone, while the player is idle", async () => {
    const { phase, events, start, end } = await play(1, idle(), { ticks: 240 });
    expect(phase).toBe("ready");
    expect(events).toEqual([]);
    end.forEach((pose, i) => {
      for (let axis = 0; axis < 3; axis++) expect(pose.position[axis]).toBeCloseTo(start[i]!.position[axis]!, 1);
    });
  });

  it("lets friends follow Punch wherever he goes", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 3 });
    const bot = befriendAll();
    let tick = 0;
    while (world.friends === 0 && tick < 3000) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    expect(world.progress).toBeCloseTo(1 / 6);
    const friend = world.troop.find((m) => m.friend)!;
    // Walk Punch to the far side of the enclosure.
    const target = { x: -world.punch.mesh.position.x * 0.8, z: -world.punch.mesh.position.z * 0.8 };
    for (let i = 0; i < 900; i++) {
      const p = world.punch.mesh.position;
      const d = Math.hypot(target.x - p.x, target.z - p.z);
      const toward = d < 0.5 ? IDLE : { x: (target.x - p.x) / d, z: (target.z - p.z) / d, jump: world.punch.grounded && i % 40 === 0, groom: false };
      tick = runTicks(1, (t) => world.step(t, toward), undefined, tick);
    }
    runTicks(240, (t) => world.step(t, IDLE), undefined, tick);
    expect(horizontalDistance(friend.mesh.position, world.punch.mesh.position)).toBeLessThan(2.5);
    expect(horizontalDistance(friend.mesh.position, friend.home)).toBeGreaterThan(3);
    world.dispose();
    dispose();
  });

  it("grooms nobody when there's nobody beside Punch", async () => {
    const { trust, phase } = await play(1, (tick) => (tick < 10 ? { x: 0.1, z: 0, jump: false, groom: false } : { ...IDLE, groom: true }), { ticks: 200 });
    expect(phase).toBe("playing");
    expect(trust.every((t) => t === 0)).toBe(true);
  });

  it("gathers the troop after the win while Punch rests, and only a fresh press once gathered lets the lantern go", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const bot = befriendAll();
    let tick = 0;
    while (world.phase !== "won" && tick < 6000) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    expect(world.progress).toBe(1);
    // Holding jump (and walking) the whole time: Punch rests, and a held key never lets the lantern go.
    tick = runTicks(300, (t) => world.step(t, { x: 1, z: 0, jump: true, groom: false }), undefined, tick);
    expect(world.phase).toBe("won");
    expect(world.canRelease).toBe(true);
    expect(Math.hypot(world.punch.velocity.x, world.punch.velocity.z)).toBeLessThan(0.1);
    for (const m of world.troop) expect(horizontalDistance(m.mesh.position, world.punch.mesh.position)).toBeLessThan(3);
    tick = runTicks(1, (t) => world.step(t, IDLE), undefined, tick);
    runTicks(1, (t) => world.step(t, { ...IDLE, jump: true }), undefined, tick);
    expect(world.phase).toBe("released");
    expect(world.canRelease).toBe(false);
    world.dispose();
    dispose();
  });

  it("places the layout from the seed", async () => {
    const a = await play(1, idle(), { ticks: 1 });
    const b = await play(2, idle(), { ticks: 1 });
    expect(a.start).not.toEqual(b.start);
  });

  it("is deterministic", async () => {
    await assertDeterministic(
      async (seed) => {
        const result = await play(seed, befriendAll(), { ticks: 900 });
        expect(result.end).not.toEqual(result.start);
        return result;
      },
      { seed: 5, otherSeed: 6 },
    );
  });
});
