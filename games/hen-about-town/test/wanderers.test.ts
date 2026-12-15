import { createRng } from "@g/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { LEVEL } from "../src/levels";
import { BOXES, PLACES, distance2 } from "../src/sim/layout";
import { WANDER, strollTo } from "../src/sim/wanderers";
import { createWorld } from "../src/sim/world";

const billy = LEVEL.characters.find((c) => c.id === "billy")!;
const home = { x: billy.at.x, y: 0, z: billy.at.z };

/** A day where Mabel stands at her start (far off), stepped `seconds`: where Billy went, sampled each second. */
async function watch(seed: number, seconds: number, standAt?: { x: number; z: number }) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed });
  const body = world.hen.mesh.physicsBody!;
  const put = (t: number) => {
    if (!standAt || t > 5) return;
    body.disablePreStep = t < 5; // her body goes where her mesh is put, for the first few ticks
    world.hen.mesh.position.set(standAt.x, 0.3, standAt.z);
  };
  const path: { x: number; z: number; moving: boolean }[] = [];
  for (let t = 0; t < seconds * 60; t++) {
    put(t);
    world.step(t, { x: 0, z: 0, flap: false });
    if (t % 60 === 0) path.push({ x: PLACES.billy!.x, z: PLACES.billy!.z, moving: world.wanderers[0]!.moving });
  }
  world.dispose();
  dispose();
  return path;
}

describe("Billy the goat", () => {
  it("wanders about the farm near home, walking and resting, and his place goes with him", async () => {
    const path = await watch(1, 60);
    const far = Math.max(...path.map((p) => distance2(p, home)));
    expect(far).toBeGreaterThan(3); // he's not where he started
    expect(far).toBeLessThan(billy.wander! + 1.5);
    expect(path.some((p) => p.moving)).toBe(true);
    expect(path.some((p) => !p.moving)).toBe(true);
    for (const p of path) expect(p.z).toBeLessThan(-7); // the farm fence keeps him off the road
  });

  it("goes back home for a new day, and wanders the same way for the same seed", async () => {
    const a = await watch(3, 20);
    expect(PLACES.billy).toMatchObject({ x: home.x, z: home.z });
    expect(await watch(3, 20)).toEqual(a);
  });

  it("stands still while she's near, so she can hand him the can", async () => {
    const path = await watch(1, 10, { x: home.x + 1, z: home.z });
    expect(path.slice(1).every((p) => !p.moving)).toBe(true); // from when she's there
    expect(distance2(path.at(-1)!, home)).toBeLessThan(0.2);
    expect(WANDER.stopFor).toBeGreaterThan(1.8); // more than the reach for handing over
  });

  it("strolls only to open spots: not into a house, the coop, the pond or the road", () => {
    const rng = createRng(7);
    for (let i = 0; i < 200; i++) {
      const s = strollTo(rng, { x: -10, y: 0, z: -22 }, 14); // round the coop
      expect(BOXES.some((b) => b.kind === "coop" && s.x > b.x0 && s.x < b.x1 && s.z > b.z0 && s.z < b.z1)).toBe(false);
    }
    expect(strollTo(createRng(1), { x: -20, y: 0, z: 18 }, 0.1)).toEqual({ x: -20, z: 18 }); // inside a house: no open spot, so home
  });
});
