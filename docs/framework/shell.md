# @g/shell: the browser shell

What every game's view repeats around its sim: keys, camera-relative movement, pause and overlays, saved bests, URL switches, and the page's base CSS (iss-hr2r3av). It's view-side only, so sim code can't import it. Game wording (HUD text, result cards) and game rules (which overlay shows when) stay in the game.

```ts
import "@g/shell/shell.css";
import { MOVE_KEYS, createHeldKeys, screenToWorld, sumAxes } from "@g/shell";
```

## Input

- `createHeldKeys(target, { keys, preventDefault? })` tracks which game keys are held (`.held`). It ignores letter case, ignores other keys, and releases everything on `blur` so no key sticks. `preventDefault` lists the keys whose browser action (scrolling, pressing a focused button) is blocked; by default every game key is. `keyName(event)` is the same normalisation.
- `sumAxes(held, MOVE_KEYS, ["x", "z"])` turns arrows and WASD into screen axes, where opposite keys cancel. Pass your own map for other axes (Teeter's Q/E turn).
- `screenToWorld(input, camera.alpha)` maps screen right and up onto the ground for an `ArcRotateCamera`, so "up" always pushes away from the camera. Other fields of `input` pass through unchanged.
- `isPauseKey(key)` is true for Esc or P.

## Overlays and pausing

- `createOverlays({ paused: el, over: el }, [controls...])`: `.show(name)` puts `.shown` on exactly one overlay (or on none, with `"none"`) and hides the in-game controls while one shows. It returns true when that changed, so a frame loop can fill a card only then.
- `fillCard(document, titleEl, linesEl, { title, lines })` fills a result card with one `<p>` per line.
- `pauseWhenHidden(document, pause)` pauses when the tab or phone goes to the background.

## Saved bests

- `createSafeStore(localStorage, "<slug>")` reads and writes `"<slug>:<key>"`. When storage is missing or throws (private mode, full), reads find nothing and writes last for the page.
- `createBest(store, "best-cm", "higher" | "lower")` keeps a positive-integer best. `.offer(result)` returns true, and saves, only when the result beats it.

## URL switches (dec-j3y1m43)

Unfinished or tuning-only behaviour stays off unless the URL turns it on:

- `numberParam(location.search, "corner", { min, max, integer })` returns `undefined` when the parameter is absent, blank or not a number (so the game's default applies), and clamps it to `min`/`max`.
- `seedParam(location.search, Math.random)` replays `?seed=123`, or draws a fresh 32-bit seed. Randomness stays in the view, never the sim.

## shell.css

Import `@g/shell/shell.css` from `main.ts`. It styles `#game`, `#status`, `#stats`, `button`, `button.primary`, `#buttons`, and `.overlay` (with `.shown`, `h2`, `p` and `.row` for its buttons). To adjust it, set these variables in the game's own `<style>`:

| Variable | Default |
|---|---|
| `--shell-bg` | `#0f1219` |
| `--shell-stats-bottom` | `14px` (raise it above bottom-row buttons) |
| `--shell-overlay-bg` | `rgba(15, 18, 25, 0.82)` |

Game-only layout, such as Teeter's Turn and Drop bar, stays in the game's `index.html`. Don't override `shell.css`'s own selectors there: Vite can load `shell.css` after the inline `<style>`, so the variables are the only reliable way to adjust it. That's also why `shell.css` gives them no `:root` defaults, only fallbacks.

## Testing

All of it runs headless. Pass an `EventTarget` for keys, plain objects for overlays, and `keyEvent`/`pointerEvent` from `@g/testing` to build events.
