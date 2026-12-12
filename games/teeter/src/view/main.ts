// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import { toCentimetres } from "../sim/rules";
import { type World, createWorld } from "../sim/world";
import { hudText } from "./hud";
import { dropGapFor, screenToWorld, viewTurnForKey } from "./controls";
import { createKeyboardInput } from "./keyboard";
import { createProgress } from "./progress";
import { type Session, canTogglePause, isPauseKey, isRunning, overSummary, overlayFor } from "./screens";
import { combineInputs, createPointerInput } from "./touch";
import { seedFromUrl } from "./tuning";
import { createView } from "./view";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const view = createView(scene, canvas);
const keyboard = createKeyboardInput(window);
const pointer = createPointerInput(canvas, () => view.unitsPerPixel(canvas.clientHeight));
const progress = createProgress(globalThis.localStorage);
const touch = matchMedia("(pointer: coarse)").matches;
const dropGap = dropGapFor(location.search, touch ? "touch" : "keys");
canvas.addEventListener("contextmenu", (event) => event.preventDefault()); // right-drag orbits the camera
window.addEventListener("resize", () => engine.resize());

let world!: World;
let bestBefore: number | undefined;
let newBest = false;
const session = { paused: false };
const now = (): Session => ({ ...session, phase: world.phase });

const start = () => {
  world?.dispose();
  session.paused = false;
  newBest = false;
  bestBefore = progress.best;
  world = createWorld(scene, physics, { seed: seedFromUrl(location.search, Math.random), dropGap });
  world.events.on("lost", ({ best }) => {
    newBest = progress.finish(toCentimetres(best));
  });
  view.dress(world);
};
start();

const setPaused = (paused: boolean) => {
  if (canTogglePause(now())) session.paused = paused;
};
window.addEventListener("keydown", (event) => {
  if (isPauseKey(event.key)) setPaused(!session.paused);
  else if (event.key.toLowerCase() === "r") start();
  else if (viewTurnForKey(event.key)) view.turnView(viewTurnForKey(event.key)!);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) setPaused(true);
});
$("pause").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));
$("turn").addEventListener("click", () => pointer.turn());
$("view-left").addEventListener("click", () => view.turnView(-1));
$("view-right").addEventListener("click", () => view.turnView(1));
$("drop").addEventListener("click", () => pointer.drop());
for (const button of document.querySelectorAll(".restart")) button.addEventListener("click", start);
for (const button of document.querySelectorAll(".exit")) button.addEventListener("click", () => location.assign("/"));

const overlays = { paused: $("overlay-paused"), over: $("overlay-over") };
const status = $("status");
const stats = $("stats");
let shown = "";
const showOverlay = () => {
  const overlay = overlayFor(now());
  if (overlay === shown) return;
  shown = overlay;
  for (const [name, element] of Object.entries(overlays)) element.classList.toggle("shown", name === overlay);
  $("buttons").hidden = overlay !== "none";
  $("view-buttons").hidden = overlay !== "none";
  $("actions").hidden = overlay !== "none";
  if (overlay !== "over") return;
  const { title, lines } = overSummary({
    height: toCentimetres(world.best),
    placed: world.placed,
    best: bestBefore,
    newBest,
  });
  $("over-title").textContent = title;
  $("over-lines").replaceChildren(...lines.map((line) => Object.assign(document.createElement("p"), { textContent: line })));
};

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    if (isRunning(now())) world.step(tick, screenToWorld(combineInputs(keyboard.read(), pointer.read()), view.camera.alpha));
  },
  onFrame: () => {
    view.animate(world);
    showOverlay();
    [status.textContent, stats.textContent] = hudText({
      phase: world.phase,
      height: toCentimetres(world.height),
      runBest: toCentimetres(world.best),
      best: progress.best,
      placed: world.placed,
      nextShape: world.nextShape,
      controls: touch ? "touch" : "keys",
    });
  },
}).start();
