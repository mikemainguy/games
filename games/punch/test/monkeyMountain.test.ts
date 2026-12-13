import { describe, expect, it } from "vitest";
import { ARENA_RADIUS, MEMORY_IDS, createLayout, groundAt } from "../src/sim/layout";
import { MASSIF } from "../src/sim/monkeyMountain";
import { TROOP_RADIUS } from "../src/sim/troop";
import { type Player, befriendAll, chaos, idle, visitMemories, wholeJourney } from "./bots";
import { play } from "./play";

describe("Monkey Mountain (?enclosure=2, dec-8jj0qe6)", () => {
  it.each([1, 2, 3])("puts every home and memory on the ground it claims, inside the wall (seed %i)", (seed) => {
    const layout = createLayout(seed, 2);
    expect(layout.homes).toHaveLength(6);
    expect(layout.memories.map((m) => m.id)).toEqual([...MEMORY_IDS]);
    for (const spot of [...layout.homes, ...layout.memories]) {
      expect(groundAt(layout, spot.x, spot.z)).toBeCloseTo(spot.y);
      expect(Math.hypot(spot.x, spot.z)).toBeLessThan(ARENA_RADIUS - 1);
    }
    expect(groundAt(layout, layout.start.x, layout.start.z)).toBe(0);
    expect(layout.homes[0]!.y).toBe(3); // the summit: the troop's top monkey, and the lookout
  });

  it("turns with the seed, the same way every time", () => {
    expect(createLayout(3, 2)).toEqual(createLayout(3, 2));
    expect(createLayout(3, 2).start).not.toEqual(createLayout(4, 2).start);
  });

  it("is solid: the troop stands on its tiers, ledge and boulders, and nobody sinks or slides off", async () => {
    const run = await play(2, idle(), { ticks: 600, enclosure: 2 });
    const homes = createLayout(2, 2).homes;
    run.end.slice(1).forEach(({ position: [x, y, z] }, i) => {
      expect(y! - TROOP_RADIUS).toBeCloseTo(homes[i]!.y, 1);
      expect(Math.hypot(x! - homes[i]!.x, z! - homes[i]!.z)).toBeLessThan(0.3);
    });
  });

  it("lets Punch walk up the slab to the first tier without a jump", async () => {
    const [a, b, c, d] = createLayout(4, 2).slabs[4]!.points; // the ramp from the ground: a and d at its foot, b and c at its top
    const foot = { x: (a!.x + d!.x) / 2, z: (a!.z + d!.z) / 2 };
    const top = { x: (b!.x + c!.x) / 2, z: (b!.z + c!.z) / 2 };
    let stage = 0;
    let highest = 0;
    const walkUp: Player = (_t, w) => {
      const p = w.punch.mesh.position;
      const goal = stage === 0 ? { x: foot.x * 1.15, z: foot.z * 1.15 } : top; // first to just past its foot, then straight up it
      if (stage === 0 && Math.hypot(goal.x - p.x, goal.z - p.z) < 0.3) stage = 1;
      if (stage === 1) highest = Math.max(highest, p.y - 0.3);
      const d = Math.hypot(goal.x - p.x, goal.z - p.z) || 1;
      return { x: (goal.x - p.x) / d, z: (goal.z - p.z) / d, jump: false, groom: false };
    };
    await play(4, walkUp, { ticks: 900, enclosure: 2 });
    expect(stage).toBe(1);
    expect(highest).toBeGreaterThan(0.95);
  });

  it("walks up its slabs gently: no ramp steeper than 22°", () => {
    for (const slab of MASSIF) expect(Math.atan(Math.hypot(slab.rise.x, slab.rise.z)) * (180 / Math.PI)).toBeLessThan(22);
  });

  it.each([1, 2, 3, 4])("is still a journey from alone to the whole troop, lantern and all (seed %i)", async (seed) => {
    const run = await play(seed, wholeJourney(), { until: (w) => w.phase === "released", enclosure: 2 });
    expect(run.phase).toBe("released");
    expect(run.friends).toBe(6);
    expect(run.chapters).toEqual([1, 2, 3, 4]);
  });

  it("has every memory spot to find, the summit included", async () => {
    const run = await play(2, visitMemories(), { ticks: 6000, until: (w) => w.remembered.size === MEMORY_IDS.length, enclosure: 2 });
    expect(run.events.filter((e) => e.startsWith("remembered")).sort()).toEqual(MEMORY_IDS.map((id) => `remembered:${id}`).sort());
  });

  it("can't be broken by chaos: 20,000 ticks, nothing goes backward and nobody leaves", async () => {
    const run = await play(5, chaos(5), { ticks: 20_000, enclosure: 2 });
    expect(run.backwards).toBe(0);
    expect(run.trustDrops).toBe(0);
    for (const { position: [x, , z] } of run.end) expect(Math.hypot(x!, z!)).toBeLessThan(ARENA_RADIUS + 0.3);
  });

  it("lets Punch befriend a monkey on the mountain", async () => {
    const run = await play(1, befriendAll(), { ticks: 3000, until: (w) => w.friends >= 3, enclosure: 2 });
    expect(run.friends).toBeGreaterThanOrEqual(3);
  });
});
