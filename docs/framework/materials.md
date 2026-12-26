# @g/materials

Twenty-five procedural materials for the view side: metal, glass, organic, glowing, stone, liquid, toon and textile. Textures are generated on the CPU when you make the material, from seeded noise that tiles. No assets are downloaded. The same options always give the same pixels. You get a **standard Babylon material** back (`PBRMaterial`, or `CellMaterial`/`GradientMaterial` for toon), so change it with Babylon's own API (pri-1frjy3q). Decision: dec-wxxdkng.

Only use it in `src/view`. Materials are rendering, so lint keeps them out of `src/sim` (dec-92zry1n).

See every preset live in the **material gallery** at `/materials/` on the portal (`apps/gallery`).

## Using it

```ts
import { createSkyEnvironment, makeMaterial } from "@g/materials";

createSkyEnvironment(scene);                    // once: metal and glass reflect this sky
ball.material = makeMaterial(scene, "polishedGold");
floor.material = makeMaterial(scene, "glazedTile", { scale: 6 });                 // 6 repeats across the UVs
crate.material = makeMaterial(scene, "woodGrain", { seed: 3, tint: "#b07040" });   // another variant, recoloured
sign.material = makeMaterial(scene, "neonTube", { tint: "#40c0ff" });             // the tint is the glow colour
new GlowLayer("glow", scene);                   // standard Babylon: halos for neon and circuitry
```

Call `createSkyEnvironment(scene)` before you rely on reflections. Without an environment texture, metal looks black and glass looks flat. If your scene already has an environment (`scene.environmentTexture`), skip it. To show the sky as the backdrop too, call `showSkybox(scene, env)`, and make the sky at 256 px per face (`size: 256`) so it isn't blurry on screen. That costs about 0.4 s at start-up with every feature on.

### Sky features (iss-7ac2kge)

A gradient alone looks generic, and game cameras usually look down, so most of what shows is below the horizon. `createSkyEnvironment` takes optional, seeded features (`seed`):

| Option | What it adds |
|---|---|
| `cloudSea: { color, shadow, gap, cover?, scale? }` | A deck of cloud below the horizon: lit tops, shade on the side away from `sun`, `gap` through the holes, hazing into the horizon |
| `wisps: { color, cover? }` | Thin streaks of high cloud above the horizon |
| `stars: 0..1` | Stars overhead, fading towards the horizon and near the sun |

Leave out what the camera can never see: each feature costs start-up time. Rolly (twilight, `games/rolly/src/view/sky.ts`) and Teeter (golden afternoon, `SKY` in `games/teeter/src/view/looks.ts`) are worked examples.

## Presets

| Family | Presets | Notes |
|---|---|---|
| metallic | `brushedSteel`, `polishedGold`, `hammeredCopper`, `rustedIron` | `brushedSteel` streaks along U, with anisotropy |
| glass | `clearGlass`, `frostedGlass`, `tintedCrystal`, `soapBubble` | Clear, frosted and bubble are alpha-blended, so you see what's behind. Crystal refracts the sky. The bubble's colours drift. |
| organic | `woodGrain`, `planks`, `moss`, `leather`, `bark` | Wood rings run across V; `planks` are 4 boards per repeat along U, with seams and butt joints (floors, crates, panelling); bark furrows run along V (up a cylinder) |
| emissive | `neonTube`, `circuitry` | Glow colour = tint. Neon bands flow and the glow flickers; circuitry pulses. Add a `GlowLayer`. |
| stone | `marble`, `glazedTile`, `brick` | Marble and tile have a clear coat. Tiles are 4 × 4 per repeat; brick is 4 courses of 2 per repeat, in running bond. |
| liquid | `water`, `ice` | Both see-through. Water's ripples drift. |
| toon | `celShaded`, `flatGradient` | `CellMaterial` / `GradientMaterial` from `@babylonjs/materials`. The gradient runs over the mesh's own Y. |
| textile | `wallpaper`, `wrappingPaper`, `burlap` | Wallpaper stripes run along V (up a wall). Wrapping paper's seed picks its print (stripes, dots or stars) and its ink (cream, or gold foil). Burlap is a coarse plain weave. Added for Overweight's workshop (dec-9s71jy8). |

`PRESETS[name]` gives each preset's `family`, `description` and default `color`. `PRESET_NAMES` lists them in gallery order.

## Options

`makeMaterial(scene, preset, options?)`

| Option | Default | What it does |
|---|---|---|
| `tint` | the preset's colour | Base colour: a `Color3` or `"#rrggbb"`. Rust, grout, veins and the circuit board keep their own colours. |
| `roughness` | `1` | Multiplies the preset's roughness: `0.5` is shinier, `2` is duller (PBR presets) |
| `scale` | `1` | Texture repeats across the mesh's UVs |
| `seed` | `1` | Each seed gives a different, repeatable variant |
| `size` | `256` | Texture size in pixels. Use 128 for small or distant things, and 512 for close-ups (generation is about 4× slower). |
| `animate` | `true` | Runs the preset's motion: scrolling ripples, bubble colours and neon bands, and pulsing glow |
| `name` | `materials.<preset>` | Material name |

The material owns its textures and its animation: `material.dispose()` frees both.

## Cost

Each textured preset takes about 20–250 ms to generate at 256 px on a desktop (all 18 take about 1 s). Make materials once while loading, not per frame, and share one material between meshes that look the same. At runtime they cost the same as any PBRMaterial with 2–4 textures. Glass, water and ice are alpha-blended, so they are sorted and drawn after opaque meshes.

## Testing a view that uses it

`NullEngine` can't create the sky's cube texture. In a game's view smoke test, call `allowRawCubeTextures(engine)` from `@g/materials/testing` on the headless engine before building the view:

```ts
import { allowRawCubeTextures } from "@g/materials/testing";

const { engine, scene, physics, dispose } = await createHeadlessScene();
allowRawCubeTextures(engine);
const view = createView(scene); // may call createSkyEnvironment and makeMaterial
```

It lives here, not in `@g/testing`, because test helpers there stay headless like the sims they drive. In tests, pass a small `size` (such as 8) when generating many materials: CI runners are much slower than a laptop.

## Lower-level pieces

- `createNoise(seed)` gives the tileable `simplex`, `fbm`, `ridged` and `worley` noise the presets use. It's handy for your own textures.
- `everyFrame(scene, material, fn)` runs `fn(seconds)` before each render until the material is disposed.

## Adding a preset

Add it to a family file in `packages/materials/src/presets/`, then register it in `presets/index.ts`. A PBR preset returns pixel maps from `maps(ctx)` (`albedo`, `orm` = occlusion/roughness/metal in R/G/B, `normal`, `emissive`) using the helpers in `maps.ts`. It sets anything else in `setup`. The preset tests check every preset automatically: the same seed gives the same pixels, the maps tile, and it builds on `NullEngine`.
