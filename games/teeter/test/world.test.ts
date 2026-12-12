import { VertexBuffer } from "@babylonjs/core";
import { assertDeterministic, createHeadlessScene, poseOf } from "@g/testing";
import { describe, expect, it } from "vitest";
import { SHAPE_NAMES } from "../src/sim/bag";
import { boxUvs, createBlockMesh } from "../src/sim/blocks";
import { DROP_CLEARANCE, MAX_TILT_DEGREES, PLATFORM_TOP } from "../src/sim/rules";
import { SHAPES } from "../src/sim/shapes";
import { type World, createWorld } from "../src/sim/world";
import { type Player, dropAt, dropAtRim, idle, stackCentre } from "./play";

interface Run {
  world: World;
  log: string[];
  /** The most the platform tipped during the run, in degrees. */
  maxTilt: number;
}

/** Plays `ticks` ticks (or until `until` holds), hands the world to `look`, then checks dispose leaves nothing. */
async function play<T>(seed: number, player: Player, ticks: number, look: (run: Run) => T, until?: (world: World) => boolean) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const world = createWorld(scene, physics, { seed });
  const run: Run = { world, log: [], maxTilt: 0 };
  world.events.on("settled", ({ placed }) => run.log.push(`settled ${placed}`));
  world.events.on("lost", ({ placed }) => run.log.push(`lost after ${placed}`));
  for (let tick = 0; tick < ticks && !until?.(world); tick++) {
    world.step(tick, player(tick, world));
    run.maxTilt = Math.max(run.maxTilt, world.platform.tilt());
  }
  const result = look(run);
  world.dispose();
  expect(scene.meshes).toHaveLength(0);
  dispose();
  return result;
}

describe("Teeter", () => {
  // Seeds where a straight tower stands past ten blocks; seed 1's bag topples it sooner (7 blocks).
  it.each([3, 4, 5])("stacks ten blocks on the centre without losing (seed %i)", async (seed) => {
    const { phase, placed, best } = await play(seed, stackCentre(), 3000, ({ world }) => ({ ...world }), (w) => w.placed >= 10);
    expect(phase).toBe("playing");
    expect(placed).toBe(10);
    expect(best).toBeGreaterThan(5);
  });

  it.each([1, 2, 3])("is lost by dropping at the rim, and stays lost (seed %i)", async (seed) => {
    const { log, phase, events } = await play(seed, dropAtRim(), 1800, ({ world, log }) => ({ log, phase: world.phase, events: log.filter((l) => l.startsWith("lost")) }));
    expect(phase).toBe("lost");
    expect(events).toHaveLength(1);
    expect(log.at(-1)).toMatch(/^lost/);
  });

  it("ignores input once lost: nothing more is dropped", async () => {
    const blocks = await play(2, dropAtRim(), 1200, ({ world }) => [world.blocks.length, world.hanging === undefined]);
    const later = await play(2, dropAtRim(), 1800, ({ world }) => [world.blocks.length, world.hanging === undefined]);
    expect(later).toEqual(blocks);
  });

  it("hangs a block and waits while the player is idle", async () => {
    const { placed, hanging, tilt } = await play(1, idle(), 120, ({ world }) => ({
      placed: world.placed,
      hanging: world.hanging?.mesh.position.y,
      tilt: world.platform.tilt(),
    }));
    expect(placed).toBe(0);
    expect(hanging).toBeGreaterThan(PLATFORM_TOP + DROP_CLEARANCE);
    expect(tilt).toBeLessThan(0.01);
  });

  it("settles a block dropped on the centre of the empty platform within 2 s", async () => {
    const log = await play(1, stackCentre(), 120, ({ log }) => log);
    expect(log).toEqual(["settled 1"]);
  });

  it("tips toward an off-centre block, and back toward level once the weight is balanced", async () => {
    const lean = (spots: [number, number][], blocks: number) =>
      play(4, dropAt(spots), 2000, ({ world }) => ({ up: world.platform.up(), shapes: world.blocks.map((b) => b.shape) }), (w) => w.placed >= blocks);
    const one = await lean([[2, 0]], 2);
    expect(one.up.x).toBeGreaterThan(0.03); // tipped toward +x
    // The second block goes where its weight balances the first's.
    const [a, b] = one.shapes.map((shape) => SHAPES[shape].mass);
    const two = await lean([[2, 0], [(-2 * a!) / b!, 0]], 2);
    expect(Math.abs(two.up.x)).toBeLessThan(one.up.x / 3);
  });

  it(`never tips past ${MAX_TILT_DEGREES}°`, async () => {
    const maxTilt = await play(2, dropAtRim(), 900, ({ maxTilt }) => maxTilt);
    expect(maxTilt).toBeGreaterThan(MAX_TILT_DEGREES / 2);
    expect(maxTilt).toBeLessThan(MAX_TILT_DEGREES + 0.5);
  });

  it("turns the hanging block a quarter turn on each press, not while held", async () => {
    const turnHeld = (): Player => (tick) => ({ x: 0, z: 0, turn: tick < 30 ? 1 : 0, drop: false });
    const angle = await play(1, turnHeld(), 40, ({ world }) => world.hanging!.mesh.rotationQuaternion!.toEulerAngles().y);
    expect(angle).toBeCloseTo(Math.PI / 2, 5);
    const tapTwice = (): Player => (tick) => ({ x: 0, z: 0, turn: tick === 5 || tick === 7 ? -1 : 0, drop: false });
    const back = await play(1, tapTwice(), 20, ({ world }) => Math.abs(world.hanging!.mesh.rotationQuaternion!.toEulerAngles().y));
    expect(back).toBeCloseTo(Math.PI, 5);
  });

  it("keeps the dropper within reach and hangs the next shape after each block settles", async () => {
    const run = await play(1, dropAt([[9, 9]]), 200, ({ world }) => ({ ...world.dropper, next: world.nextShape }));
    expect(Math.hypot(run.x, run.z)).toBeCloseTo(3.5, 5);
    const shapes = await play(1, stackCentre(), 3000, ({ world }) => world.blocks.map((b) => b.shape), (w) => w.placed >= 3);
    const nexts: string[] = [];
    await play(1, stackCentre(), 3000, ({ world }) => nexts.push(world.nextShape), (w) => w.placed >= 2);
    expect(shapes.slice(0, 2).every((s) => s in SHAPES)).toBe(true);
    expect(nexts[0]).toBe(shapes[2]);
  });

  it("hangs the block higher when the world is given a bigger drop gap", async () => {
    const hang = async (dropGap?: number) => {
      const { scene, physics, dispose } = await createHeadlessScene();
      const world = createWorld(scene, physics, { seed: 1, dropGap });
      world.step(0, idle()(0, world));
      const y = world.hanging!.mesh.position.y;
      world.dispose();
      dispose();
      return y;
    };
    expect((await hang(1.5)) - (await hang())).toBeCloseTo(1.5 - DROP_CLEARANCE);
  });

  it("raises the hanging block above the tower as it grows", async () => {
    const heights = await play(
      5,
      stackCentre(),
      3000,
      ({ world }) => ({ hang: world.hanging!.mesh.position.y, height: world.height }),
      (w) => w.placed >= 4 && w.hanging !== undefined,
    );
    expect(heights.hang).toBeGreaterThan(heights.height + PLATFORM_TOP);
  });

  it("deals shapes from the seed", async () => {
    const order = (seed: number) => play(seed, stackCentre(), 3000, ({ world }) => world.blocks.map((b) => b.shape).join(), (w) => w.placed >= 5);
    expect(await order(1)).toBe(await order(1));
    expect(await order(1)).not.toBe(await order(2));
  });

  it("is deterministic", async () => {
    await assertDeterministic(
      async (seed) =>
        play(seed, stackCentre(), 600, ({ world }) => {
          const pose = poseOf([world.platform.mesh, ...world.blocks.map((b) => b.mesh)]);
          expect(world.blocks.length).toBeGreaterThan(2); // guard: something was dropped
          return pose;
        }),
      { seed: 7, otherSeed: 8 },
    );
  });
});

describe("block meshes", () => {
  it("project texture coordinates onto each face's main axis", () => {
    // A face facing +x takes (z, y), one facing +y takes (x, z), one facing +z takes (x, y); all offset by 0.5.
    const positions = [0.1, 0.2, 0.3, 0.1, 0.2, 0.3, 0.1, 0.2, 0.3];
    const normals = [1, 0, 0, 0, -1, 0, 0, 0.2, 0.9];
    expect(boxUvs(positions, normals).map((n) => +n.toFixed(2))).toEqual([0.8, 0.7, 0.6, 0.8, 0.6, 0.7]);
  });

  it("give every shape, the hand-built wedge included, texture coordinates", async () => {
    const { scene, dispose } = await createHeadlessScene();
    for (const shape of SHAPE_NAMES) {
      const mesh = createBlockMesh(scene, shape, shape);
      expect(mesh.getVerticesData(VertexBuffer.UVKind)?.length).toBe(mesh.getTotalVertices() * 2);
    }
    dispose();
  });
});
