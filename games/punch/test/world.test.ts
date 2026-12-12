import { assertDeterministic, createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { IDLE } from "../src/sim/input";
import { STARTLE_LOSS, horizontalDistance } from "../src/sim/rules";
import { createWorld } from "../src/sim/world";
import { TIPTOE, befriendAll, idle, rushIn, runLaps } from "./bots";
import { play } from "./play";

describe("For Punch", () => {
  it.each([1, 2, 3, 4])("is won by tiptoeing up to every monkey and grooming it (seed %i)", async (seed) => {
    const { phase, events, friends, played } = await play(seed, befriendAll(), { until: (w) => w.phase === "won" });
    expect(phase).toBe("won");
    expect(friends).toBe(6);
    expect(events.filter((e) => e.startsWith("befriended"))).toHaveLength(6);
    expect(events.filter((e) => e.startsWith("startled"))).toEqual([]); // careful players never startle anyone
    expect(events.at(-1)).toBe(`won:${played}`);
  });

  it("is lost at sunset by a player who never grooms, and stays lost", async () => {
    const { phase, events, played } = await play(1, runLaps(), { dayTicks: 600, ticks: 900 });
    expect(phase).toBe("lost");
    expect(played).toBe(600);
    expect(events).toEqual(["started@0", "lost:0"]);
  });

  it("doesn't start the day, or move anyone, while the player is idle", async () => {
    const { phase, events, played, start, end } = await play(1, idle(), { ticks: 240 });
    expect(phase).toBe("ready");
    expect(events).toEqual([]);
    expect(played).toBe(0);
    end.forEach((pose, i) => {
      for (let axis = 0; axis < 3; axis++) expect(pose.position[axis]).toBeCloseTo(start[i]!.position[axis]!, 1);
    });
  });

  it("startles a monkey when Punch rushes in: it loses trust, hops away, then goes home", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 2 });
    const careful = befriendAll();
    const rush = rushIn();
    let tick = 0;
    // Groom the first monkey a little, then back off, then rush in.
    while (world.grooming === undefined && tick < 2000) tick = runTicks(1, (t) => world.step(t, careful(t, world)), undefined, tick);
    const target = world.grooming!;
    tick = runTicks(60, (t) => world.step(t, careful(t, world)), undefined, tick);
    const trust = world.troop[target]!.trust;
    expect(trust).toBeGreaterThan(0.2);
    const startled: number[] = [];
    world.events.on("startled", ({ monkey }) => startled.push(monkey));
    const away = world.troop[target]!.mesh.position.subtract(world.punch.mesh.position).normalize();
    // Tiptoe away: hurrying off would startle it too.
    tick = runTicks(150, (t) => world.step(t, { x: -away.x * TIPTOE, z: -away.z * TIPTOE, jump: false, groom: false }), undefined, tick);
    expect(startled).toEqual([]);
    for (let i = 0; i < 200 && startled.length === 0; i++) tick = runTicks(1, (t) => world.step(t, rush(t, world)), undefined, tick);
    expect(startled).toEqual([target]);
    expect(world.troop[target]!.trust).toBeCloseTo(Math.max(0, trust - STARTLE_LOSS), 6);
    tick = runTicks(20, (t) => world.step(t, IDLE), undefined, tick);
    expect(world.troop[target]!.grounded).toBe(false); // mid-hop
    runTicks(600, (t) => world.step(t, IDLE), undefined, tick);
    const m = world.troop[target]!;
    expect(horizontalDistance(m.mesh.position, m.home)).toBeLessThan(0.5);
    world.dispose();
    dispose();
  });

  it("lets friends follow Punch wherever he goes", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 3 });
    const bot = befriendAll();
    let tick = 0;
    while (world.friends === 0 && tick < 3000) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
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

  it("keeps the troop moving after the win, while Punch rests", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const world = createWorld(scene, physics, { seed: 1 });
    const bot = befriendAll();
    let tick = 0;
    while (world.phase !== "won" && tick < 6000) tick = runTicks(1, (t) => world.step(t, bot(t, world)), undefined, tick);
    const played = world.played;
    runTicks(300, (t) => world.step(t, { x: 1, z: 0, jump: true, groom: false }), undefined, tick);
    expect(world.played).toBe(played);
    expect(Math.hypot(world.punch.velocity.x, world.punch.velocity.z)).toBeLessThan(0.1);
    for (const m of world.troop) expect(horizontalDistance(m.mesh.position, world.punch.mesh.position)).toBeLessThan(3);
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
