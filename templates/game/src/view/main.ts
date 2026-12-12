// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import "@g/shell/shell.css";
import { createOverlays, isPauseKey, pauseWhenHidden, seedParam } from "@g/shell";
import { type World, createWorld } from "../sim/world";
import { statusText } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { createView } from "./view";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");
const status = $("status");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const view = createView(scene, canvas);
const keyboard = createKeyboardInput(window);
window.addEventListener("resize", () => engine.resize());

// `?seed=123` replays one layout (a URL switch, docs/framework/shell.md).
let seed = seedParam(location.search, Math.random);
let world: World = createWorld(scene, physics, { seed });
view.dress(world);

let paused = false;
const overlays = createOverlays({ paused: $("overlay-paused") }, [$("buttons")]);
const setPaused = (value: boolean) => {
  paused = value;
};
pauseWhenHidden(document, () => setPaused(true));
$("pause").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));

window.addEventListener("keydown", (event) => {
  if (isPauseKey(event.key)) setPaused(!paused);
  if (event.key.toLowerCase() !== "r") return;
  world.dispose();
  world = createWorld(scene, physics, { seed: ++seed });
  view.dress(world);
});

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    if (!paused) world.step(tick, keyboard.read());
  },
  onFrame: () => {
    overlays.show(paused ? "paused" : "none");
    status.textContent = statusText(world.phase);
  },
}).start();
