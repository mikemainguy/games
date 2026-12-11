// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import { type World, createWorld } from "../sim/world";
import { statusText } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { createView } from "./view";

const STEP_MS = 1000 / 60;
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const status = document.querySelector<HTMLElement>("#status")!;

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const view = createView(scene, canvas);
const keyboard = createKeyboardInput(window);

let seed = 1;
let world: World = createWorld(scene, physics, { seed });
view.dress(world);

window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() !== "r") return;
  world.dispose();
  world = createWorld(scene, physics, { seed: ++seed });
  view.dress(world);
});

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => world.step(tick, keyboard.read()),
  onFrame: () => {
    status.textContent = statusText(world.phase);
  },
}).start();
