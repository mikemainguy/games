# @g/testing

Every game's sim is tested headless in Node with Vitest: no browser, canvas or GPU (dec-rk9y6jr). Coverage must stay ≥90% (gol-8g8pce8); the shared Vitest preset enforces it.

```ts
import { assertDeterministic, createHeadlessScene, poseOf, runTicks, scriptInputs } from "@g/testing";
```

## A complete sim test

```ts
import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, Vector3 } from "@babylonjs/core";
import { createRng } from "@g/core";
import { assertDeterministic, createHeadlessScene, poseOf, runTicks, scriptInputs } from "@g/testing";
import { describe, expect, it } from "vitest";

interface Input { push: boolean }

/** Build everything from the seed, run scripted ticks, return what can be observed. */
async function play(seed: number, pushes: Record<number, Input>) {
  const { scene, physics, dispose } = await createHeadlessScene(); // NullEngine + RapierPlugin, 60 ticks/s
  const rng = createRng(seed);

  const ground = MeshBuilder.CreateBox("ground", { width: 40, height: 1, depth: 40 }, scene);
  new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene);
  const ball = MeshBuilder.CreateSphere("ball", { diameter: 1 }, scene);
  ball.position.set(rng.range(-2, 2), 1, 0);
  const body = new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1 }, scene).body;

  const start = poseOf([ball]);
  runTicks(180, (tick, input) => {
    if (input.push) body.applyImpulse(new Vector3(2, 0, 0), ball.position);
    physics.step();
  }, scriptInputs({ push: false }, pushes));

  const result = { start, end: poseOf([ball]) };
  dispose();
  return result;
}

describe("push ball", () => {
  it("moves the ball right when pushed", async () => {
    const { start, end } = await play(1, { 30: { push: true } });
    expect(end[0]!.position[0]).toBeGreaterThan(start[0]!.position[0]!);
  });

  it("is deterministic", async () => {
    await assertDeterministic(async (seed) => {
      const { start, end } = await play(seed, { 30: { push: true } });
      expect(end).not.toEqual(start); // guard: two frozen runs would be trivially equal
      return end;
    }, { seed: 1, otherSeed: 2 });
  });
});
```

In a real game, `play` calls the game's own sim module from `src/sim/`, not inline setup like this.

## API

| Helper | What it does |
|---|---|
| `createHeadlessScene({ stepMs?, gravity?, ...pluginOptions })` | `NullEngine` + `Scene` + `enablePhysics`. Returns `{ engine, scene, physics, dispose }`. Physics moves only on `physics.step()`. `stepMs` defaults to `TEST_STEP_MS` (1000/60). |
| `runTicks(count, step, input?, startTick = 0)` | Calls `step(tick, input)` for each tick and returns the next tick number, so runs can be chained. |
| `scriptInputs(idle, { [tick]: input })` | Input script: the listed input on those ticks, `idle` on all others. |
| `poseOf(nodes)` | Exact `{ name, position, rotation }` snapshot for `toEqual`. No rounding, because determinism means bit-identical. |
| `assertDeterministic(run, { seed, otherSeed? })` | Runs `run(seed)` twice and requires equal results; with `otherSeed`, requires a different result, which proves the seed is used. |

## Rules of thumb

- Build the whole scene inside `run` / `play`. State shared between runs (module-level variables, a reused scene) is the usual cause of "not deterministic" failures.
- Always guard that something happened. `assertDeterministic` can't tell a deterministic sim from one that never moved.
- Drive time only through ticks. Never use `setTimeout`, `Date.now` or `scene.render()` loops in sim tests.
- `scene.render()` needs a camera, and sim tests should never need to render.
