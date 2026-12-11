// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import { LEVELS } from "../sim/levels";
import { type World, createWorld } from "../sim/world";
import { screenToWorld } from "./controls";
import { hudText } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { levelForKey } from "./levelKeys";
import { createProgress } from "./progress";
import { CAMERA_ALPHA, createView } from "./view";

const STEP_MS = 1000 / 60;
const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const status = document.querySelector<HTMLElement>("#status")!;
const stats = document.querySelector<HTMLElement>("#stats")!;

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const view = createView(scene);
const keyboard = createKeyboardInput(window);
const progress = createProgress(globalThis.localStorage, LEVELS.length);
window.addEventListener("resize", () => engine.resize());

let level = progress.unlocked - 1;
let newBest = false;
let world: World | undefined;
const load = (index: number) => {
  world?.dispose();
  level = index;
  newBest = false;
  world = createWorld(scene, physics, { level: LEVELS[level]! });
  world.events.on("won", ({ timeTicks }) => {
    newBest = progress.finish(level, timeTicks);
  });
  view.dress(world);
};
load(level);

window.addEventListener("keydown", (event) => {
  const next = levelForKey(event.key, { current: level, phase: world!.phase, unlocked: progress.unlocked });
  if (next !== undefined) load(next);
});

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => world!.step(tick, screenToWorld(keyboard.read(), CAMERA_ALPHA)),
  onFrame: ({ steps }) => {
    view.animate(world!, steps * STEP_MS);
    [status.textContent, stats.textContent] = hudText({
      level,
      levelName: LEVELS[level]!.name,
      levelCount: LEVELS.length,
      phase: world!.phase,
      coinsLeft: world!.coinsLeft,
      coinCount: world!.coins.length,
      timeTicks: world!.timeTicks,
      best: progress.best(level),
      newBest,
    });
  },
}).start();
