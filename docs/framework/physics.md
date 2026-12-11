# @g/physics

Physics is [rapierphysicsplugin](https://www.npmjs.com/package/rapierphysicsplugin), a drop-in for Babylon's Havok plugin (dec-v1199rb). Bodies are created with **standard Babylon APIs**: `PhysicsAggregate`, `PhysicsBody`, `PhysicsShape*` (pri-1frjy3q). For anything about bodies, shapes, joints, motors, materials, filters or queries, read the plugin's USAGE.md (in the `@rapierphysicsplugin/client` package and the plugin repo). Babylon's Havok docs apply too, apart from the differences it lists.

`@g/physics` does only two things:
1. Loads Rapier through the plugin (`initPhysics`).
2. Enables the plugin on a scene **and takes physics stepping away from the render loop** (`enablePhysics`).

```ts
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, Vector3 } from "@babylonjs/core";

const STEP_MS = 1000 / 60;
const rapier = await initPhysics(); // once per page; later calls return the same module
const physics = enablePhysics(scene, rapier, { stepMs: STEP_MS }); // gravity defaults to (0, -9.81, 0)

const ground = MeshBuilder.CreateBox("ground", { width: 20, height: 1, depth: 20 }, scene);
new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene);

const ball = MeshBuilder.CreateSphere("ball", { diameter: 1 }, scene);
ball.position.y = 5;
new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 1, restitution: 0.6 }, scene);

// One physics step per sim tick, never per frame:
const stepper = createFixedStepper({ stepMs: STEP_MS });
stepper.advance(elapsedMs, () => physics.step()); // the view layer calls this from its render loop
```

## Why stepping is taken away from rendering

By default Babylon steps physics once per **rendered frame**, and the plugin always advances exactly one fixed timestep per call. Left alone, physics would run at half speed at 30 fps. `enablePhysics` sets `scene.physicsEnabled = false`, so `scene.render()` never steps physics. `physics.step()` runs Babylon's same sequence once per sim tick instead:

1. `scene.onBeforePhysicsObservable`
2. the plugin step
3. `scene.onAfterPhysicsObservable`

Code that hooks those observables still works. Tests check that rendering doesn't move bodies, and that 30 fps and 60 fps give identical results for the same elapsed time.

## Options

`enablePhysics(scene, rapier, { stepMs, gravity?, ...RapierPluginOptions })`. The rest of the options go straight to `RapierPlugin`: `defaultDensity`, `fluidMedium`, `massRatioWarning`, `materialWarnings`, `filterMaskWarning`. It returns `{ plugin, engine, stepMs, step() }`. Use `plugin` for plugin-only APIs such as `plugin.setLinearDamping(body, 0.1)`.

## Determinism

The same seed, the same body creation order and the same tick count give identical transforms (pri-t6n2ecr; tested). Keep it that way:
- Create bodies in the same order every run. Iterate arrays, not object keys of unknown order.
- Take all randomness from the seeded `Rng` in `@g/core`.
- Rapier stores values as 32-bit floats, so differences smaller than float32 precision vanish on input.

## Tests

Sim tests run headless in Node: `new Scene(new NullEngine())` plus `enablePhysics`. No browser or GPU is needed. `scene.render()` in a test needs a camera; stepping physics doesn't.

## Not covered yet

- **Networked mode** (`NetworkedRapierPlugin` + `PhysicsServer`): hosting is decided at the first multiplayer game (dec-m5ae9h6, que-fzvqy69).
- **SIMD backend:** `initPhysics` uses the plugin's compat build, which works everywhere with no extra package.

If the plugin is missing something or misbehaves, fix it upstream in rapierphysicsplugin and bump the pinned version. Don't work around it here (pri-3jnkhjk).
