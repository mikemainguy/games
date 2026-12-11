# @g/config

Shared presets for every workspace package. Each package has its own small config files that call these.

## ESLint: boundary rules

```js
// eslint.config.js in a game or the template: sim rules apply to src/sim/** automatically
import { defineEslintConfig } from "@g/config/eslint";
export default defineEslintConfig();
```

```js
// eslint.config.js in a pure-sim framework package (core, physics): all of src/ is sim
import { defineEslintConfig, simBoundary } from "@g/config/eslint";
export default defineEslintConfig(simBoundary(["src/**"]));
```

| Where | Rule | Why |
|---|---|---|
| Sim code | Headless Babylon only. Allowed: `Scene`, `NullEngine`, nodes, meshes and `MeshBuilder`, maths, physics (`PhysicsAggregate`, `PhysicsMaterial`…), `@rapierphysicsplugin/*`. Banned, type-only imports included: rendering engines, materials, textures, cameras, lights, layers, renderers, pipelines, post-processes, particles, scene loaders, `import * as BABYLON`, `@babylonjs/{gui,loaders,materials,inspector,post-processes,procedural-textures}` and the legacy `babylonjs*` packages | Sim runs and is tested in Node on `NullEngine` (dec-92zry1n) |
| Sim code | No `Math.random`, `Date.now`, `performance.now`, `new Date()`, `crypto` randomness, `setTimeout`, `setInterval` or `requestAnimationFrame` | Same seed + same inputs = same result (pri-t6n2ecr) |
| Sim code | No relative imports through a `view` folder (`../view/hud`, `./view`…) | The view depends on the sim, never the reverse (pri-w7jevfq) |
| Everywhere | No imports from `@game/*` | Games are not libraries. Shared code moves to `packages/` (dec-2749wtf) |
| Everywhere | `g/no-package-escape`: no relative import that leaves its package | Blocks `../../other-game/src/x` |

Naming: game packages are named `@game/<slug>`, framework packages `@g/<name>`.

Rendering names from `@babylonjs/core` are matched by shape (`…Material`, `…Texture`, `…Camera`, `…Light`, `…Layer`, `…Renderer`, `…Pipeline`, `…PostProcess`, `…ParticleSystem`, plus the engines and loaders), so new Babylon classes are covered without a list to maintain. A rendering class with an unusual name (e.g. `SpriteManager`) can slip through: this is a guardrail, not a proof. Review keeps the line.

Use the seeded RNG and tick counter passed into the sim instead of the banned globals. If a rule is wrong for a specific line, fix the design rather than disabling the rule. Disabling one needs a recorded Vrek decision.

## TypeScript

`tsconfig.base.json` is strict, Bundler module resolution, `noEmit`; use it for sim and framework packages. `tsconfig.dom.json` adds DOM libs for view code. Pinned to TypeScript 6 (dec-jpz0xs4).

## Vitest

`defineVitestConfig(overrides)` gives a Node environment and v8 coverage over `src/**`, and fails below 90% (gol-8g8pce8).

## Vite

`defineGameViteConfig({ slug }, overrides)` builds the game for `/games/<slug>/`, where the portal serves it (dec-qakw8pj). Slugs are lowercase letters, digits and single hyphens.
