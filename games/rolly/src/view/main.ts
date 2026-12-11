// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import { LEVELS } from "../sim/levels";
import { type World, createWorld } from "../sim/world";
import { combineInput } from "./controls";
import { hudText } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { levelForKey } from "./levelKeys";
import { createMotionInput, requestMotionPermission } from "./motion";
import { createProgress } from "./progress";
import { CAMERA_ALPHA, createView } from "./view";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const view = createView(scene);
const keyboard = createKeyboardInput(window);
const progress = createProgress(globalThis.localStorage, LEVELS.length);
const fit = () => {
  engine.resize();
  view.fit(canvas.clientWidth / Math.max(1, canvas.clientHeight));
};
window.addEventListener("resize", fit);
fit();

// Phones (iss-agpghyn): tilt to roll, lift or tap to jump.
const phone = matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window;
const motion = phone
  ? createMotionInput({
      target: window,
      screenAngle: () => screen.orientation?.angle ?? 0,
      now: () => performance.now(),
    })
  : undefined;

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

const choose = (key: string) => {
  const next = levelForKey(key, { current: level, phase: world!.phase, unlocked: progress.unlocked });
  if (next !== undefined) load(next);
};
window.addEventListener("keydown", (event) => choose(event.key));

if (motion) {
  document.body.classList.add("phone");
  const start = $("start");
  start.addEventListener("click", async () => {
    const allowed = await requestMotionPermission([
      globalThis.DeviceOrientationEvent as never,
      globalThis.DeviceMotionEvent as never,
    ]);
    if (!allowed) {
      start.firstElementChild!.textContent = "Motion access was refused. Allow it for this site in your browser settings, then reload.";
      return;
    }
    motion.recalibrate();
    start.classList.add("hidden");
  });
  canvas.addEventListener("touchstart", () => motion.tap(), { passive: true });
  $("calibrate").addEventListener("click", () => motion.recalibrate());
  $("retry").addEventListener("click", () => choose("r"));
  $("next").addEventListener("click", () => choose("Enter"));
}

const status = $("status");
const stats = $("stats");
const nextButton = $<HTMLButtonElement>("next");
createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => world!.step(tick, combineInput(keyboard.read(), motion?.read(), CAMERA_ALPHA)),
  onFrame: ({ steps }) => {
    view.animate(world!, steps * STEP_MS);
    nextButton.hidden = !(world!.phase === "won" && level + 1 < progress.unlocked);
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
      controls: motion ? "tilt" : "keys",
    });
  },
}).start();
