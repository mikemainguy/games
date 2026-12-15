import { assertDeterministic, createHeadlessScene, poseOf, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import type { Input } from "../src/sim/input";
import { type World, createWorld } from "../src/sim/world";
import { YARD, inYard } from "../src/sim/layout";
import { front } from "../src/sim/traffic";
import { DAY_ROUTE, routePlayer } from "./player";

type Player = (world: World, tick: number) => Input;

async function play(seed: number, player: Player, ticks: number) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed });
  const events: string[] = [];
  for (const name of ["bump", "delivered", "pickedUp", "chickJoined", "chickHome", "chickBumped", "done"] as const)
    world.events.on(name, (e) => events.push(`${name}${"index" in e ? e.index : "chick" in e ? e.chick : ""}`));
  let tick = 0;
  runTicks(ticks, (t) => {
    tick = t;
    if (world.phase === "playing") world.step(t, player(world, t));
  });
  const result = {
    phase: world.phase,
    events,
    tick,
    bumps: world.bumps,
    errands: { ...world.errands },
    chicks: world.chicks.map((c) => c.state),
    hen: poseOf([world.hen.mesh]),
  };
  world.dispose();
  dispose();
  return result;
}

describe("Hen About Town: a day", () => {
  it.each([1, 2, 3])("is finished by the careful route: every delivery made and every chick home (seed %i)", async (seed) => {
    const run = await play(seed, routePlayer(DAY_ROUTE), 60 * 240);
    expect(run.events.filter((e) => e.startsWith("delivered"))).toEqual(["delivered0", "delivered1", "delivered2", "delivered3", "delivered4"]);
    expect(run.chicks).toEqual(["home", "home", "home"]);
    expect(run.phase).toBe("done");
    expect(run.events.at(-1)).toBe("done");
  });

  it("bumps her when she dawdles in traffic: the letter drops and she can pick it up again", async () => {
    // She waits on the sidewalk until a driver who won't notice her is close, then steps out in front of the car.
    const out = routePlayer([{ to: [0, -9] }, { to: [0, -4.6] }, { to: [-20, -4.6] }]);
    let fetched = false;
    let stepping = false;
    const player: Player = (world) => {
      if (world.bumps === 0) {
        stepping ||= world.vehicles.some((v) => v.lane === 0 && !v.attentive && v.v > 8 && -20 - front(v) > 9 && -20 - front(v) < 14);
        return stepping ? { x: 0, z: 1, flap: false } : out(world);
      }
      const dropped = world.errands.items.find((s) => s.state === "lying")?.at;
      if (!dropped || world.dazed > 0) return { x: 0, z: 0, flap: false };
      fetched = true;
      const at = world.hen.feet();
      const d = Math.hypot(dropped.x - at.x, dropped.z - at.z) || 1;
      return { x: (dropped.x - at.x) / d, z: (dropped.z - at.z) / d, flap: false };
    };
    const run = await play(1, player, 60 * 60);
    expect(run.bumps).toBeGreaterThan(0);
    expect(fetched).toBe(true);
    const bump = run.events.indexOf("bump");
    expect(bump).toBeGreaterThanOrEqual(0);
    expect(run.events.slice(bump)).toContain("pickedUp0");
    expect(run.errands.carrying).toBe(true);
  });

  it("drops what she carries when she flaps, and takes it back only once she's down again", async () => {
    // She sets off east with the letter in her beak, flaps once on the way, lands on, then walks back for it.
    let [took, landed, back]: [{ x: number; z: number } | undefined, { x: number; z: number; carrying: boolean } | undefined, boolean] = [undefined, undefined, false];
    let airborneWithIt = false;
    const player: Player = (world, t) => {
      const lying = world.errands.items[0]!;
      if (!world.hen.grounded && world.errands.carrying && took) airborneWithIt = true;
      if (t < 20) return { x: 1, z: 0, flap: false };
      if (t === 20) {
        took = { ...world.hen.feet() };
        return { x: 1, z: 0, flap: true };
      }
      if (t < 90) return { x: 1, z: 0, flap: false };
      if (!landed) landed = { ...world.hen.feet(), carrying: world.errands.carrying };
      if (world.errands.carrying || !lying.at) return { x: 0, z: 0, flap: false };
      back = true;
      const at = world.hen.feet();
      const d = Math.hypot(lying.at.x - at.x, lying.at.z - at.z) || 1;
      return { x: (lying.at.x - at.x) / d, z: (lying.at.z - at.z) / d, flap: false };
    };
    const run = await play(1, player, 60 * 6);
    expect(took).toBeDefined();
    expect(landed!.carrying).toBe(false); // she left it behind
    expect(Math.hypot(landed!.x - took!.x, landed!.z - took!.z)).toBeGreaterThan(1.5); // landing well past it
    expect(airborneWithIt).toBe(false);
    expect(back).toBe(true);
    expect(run.events).toContain("pickedUp0"); // walked back and took it again
    expect(run.errands.carrying).toBe(true);
    expect(run.bumps).toBe(0);
  });

  it("lets her into her yard through the gate, and out again only over the fence, with a flap or two", async () => {
    const inside = routePlayer([{ to: [-10, -17] }, { to: [-10, -21.5] }, { to: [-13, -21.5] }]);
    let [wasIn, gate, flaps, last] = [false, 0, 0, { x: 0, z: 0 }];
    const player: Player = (world, t) => {
      if (!wasIn) {
        wasIn = inYard(world.hen.feet()) && world.hen.feet().x < -12.5; // in, and over by the fence west of the gate (she left it open)
        gate = Math.abs(world.gate.rotationQuaternion!.y);
        return inside(world);
      }
      // North at the fence, well clear of the open gate: up as she reaches it, then again at the top of her rise.
      const at = world.hen.feet();
      last = at;
      const flap = at.z > -20.2 && flaps < 2 && t % 24 === 0 && (flaps === 0 || world.hen.velocity.y < 0.5);
      if (flap) flaps++;
      return { x: (-13 - at.x) * 0.5, z: 1, flap };
    };
    await play(1, player, 60 * 12);
    expect(wasIn).toBe(true);
    expect(gate).toBeGreaterThan(0.3); // she pushed it open, going in
    expect(flaps).toBe(2);
    expect(last.z).toBeGreaterThan(YARD.z1 + 0.5); // over the fence and out
    expect(inYard(last)).toBe(false);
  });

  it("is deterministic", async () => {
    await assertDeterministic(
      async (seed) => {
        const run = await play(seed, routePlayer(DAY_ROUTE), 60 * 40);
        expect(run.events).toContain("chickJoined0"); // guard: she got somewhere
        return run;
      },
      { seed: 4 },
    );
  });
});
