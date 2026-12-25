# @g/render

The view side of a game: the only place real time, the real `Engine`, cameras, materials and lights are allowed (dec-92zry1n, pri-w7jevfq). `@g/render` provides one thing: **the game loop**. Real time goes in, fixed sim ticks run, then the scene renders.

Everything else in the view is **standard Babylon** (pri-1frjy3q). There are no wrappers for engines, cameras or materials; use Babylon's own.

## Wiring a game (src/view/main.ts)

```ts
import { ArcRotateCamera, Color3, Engine, HemisphericLight, Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import { createWorld } from "../sim/world"; // the game's headless sim: builds nodes and physics bodies

const STEP_MS = 1000 / 60;
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const engine = new Engine(canvas, true);           // standard Babylon
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const world = createWorld(scene, { seed: 1 });     // sim: headless nodes + PhysicsAggregates

// View: camera, light, materials. Standard Babylon, attached to the sim's nodes.
const camera = new ArcRotateCamera("camera", -Math.PI / 2, 1.1, 15, Vector3.Zero(), scene);
camera.attachControl(canvas, true);
new HemisphericLight("light", new Vector3(0, 1, 0), scene);
const red = new StandardMaterial("red", scene);
red.diffuseColor = Color3.Red();
world.ball.material = red;

// The loop: real time → fixed ticks → render.
const loop = createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    world.step(tick, input.read()); // game rules for this tick
    physics.step();                 // then one physics step
  },
});
loop.start();
```

To follow a moving object, use Babylon's `FollowCamera`, or set `camera.lockedTarget = world.ball`.

## API

`createGameLoop({ scene, stepper, step, onFrame? })` returns `{ frame, start, stop, running }`.

| Member | What it does |
|---|---|
| `frame(elapsedMs)` | Runs the sim ticks owed for `elapsedMs` (via the `@g/core` stepper), calls `onFrame(result)`, then `scene.render()` once. Tests call it directly. |
| `start()` | `engine.runRenderLoop`, fed with `engine.getDeltaTime()`, and window resize → `engine.resize()`. Calling it twice is harmless. |
| `stop()` | Stops the render loop and unhooks resize. Calling it twice is harmless. |
| `onFrame(result)` | `{ steps, alpha, droppedMs }` each frame, for debug overlays, or interpolation later. |

The loop guarantees physics speed follows elapsed time, not frame rate: 30 fps and 60 fps give identical results (tested). After a stall, such as a background tab, at most 5 ticks catch up, and the rest is reported as `droppedMs`.

## Cross-fading clips

`startFade(clip)`, `fadeTowards(fade, want, k)` and `weightOf(fade, clip)` blend a rigged model's animation groups with at most two weighted at a time, their weights summing to exactly 1. Babylon slerps a bone's rotation correctly only then: with three or more clips weighted (even at 1e-100, as an exponential fade leaves them), or two short of 1, it takes another path that collapses the pose. Each frame, call `fadeTowards` with the clip you want and how far to go (0–1), then set every group's `weight` to `weightOf(fade, group)`. A fade within 1% of done snaps, so the clip going out stops at exactly 0. Hen About Town's animals and Overweight's elf use it.

## Not built (yet)

- **Interpolation between ticks.** Bodies move in whole ticks. At 60 ticks/s on a 60 Hz display that's smooth. On 120 Hz+ displays it may look slightly steppy. If a game shows that, use `alpha` from `onFrame`, and extract a helper once a second game needs it (pri-hdnyt8t).
- **Camera rigs and visual helpers.** Use Babylon's cameras directly. For ready-made procedural materials (metal, glass, wood, neon…), see `@g/materials` ([materials.md](materials.md)).
