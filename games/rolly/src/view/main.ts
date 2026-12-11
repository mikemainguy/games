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
import { isInspectKey } from "./inspect";
import { levelForKey } from "./levelKeys";
import { zoomByKey, zoomByWheel } from "./zoom";
import { createMotionInput, requestMotionPermission } from "./motion";
import { createProgress } from "./progress";
import { type Session, canTogglePause, completeSummary, isPauseKey, isRunning, overlayFor } from "./screens";
import { cornerFromUrl } from "./tuning";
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
  ? createMotionInput({ target: window, screenAngle: () => screen.orientation?.angle ?? 0, now: () => performance.now() })
  : undefined;
if (phone) document.body.classList.add("phone");

let level = progress.unlocked - 1;
let newBest = false;
let world!: World;
const session = { started: !phone, paused: false };
const now = (): Session => ({ ...session, phase: world.phase });

const load = (index: number) => {
  world?.dispose();
  level = index;
  newBest = false;
  session.paused = false;
  world = createWorld(scene, physics, { level: LEVELS[level]!, corner: cornerFromUrl(location.search) });
  world.events.on("won", ({ timeTicks }) => {
    newBest = progress.finish(level, timeTicks);
  });
  view.dress(world);
  motion?.recalibrate();
};
load(level);

const choose = (key: string) => {
  const next = levelForKey(key, { current: level, phase: world.phase, unlocked: progress.unlocked });
  if (next !== undefined) load(next);
};
const setPaused = (paused: boolean) => {
  if (!canTogglePause(now()) || session.paused === paused) return;
  session.paused = paused;
  if (!paused) motion?.recalibrate(); // the hold angle has probably changed
};
const exit = () => location.assign("/");

window.addEventListener("keydown", (event) => {
  if (isPauseKey(event.key)) setPaused(!session.paused);
  else if (isInspectKey(event.key)) view.inspect(world);
  else if (zoomByKey(view.camera.radius, event.key) !== undefined) view.zoomTo(zoomByKey(view.camera.radius, event.key)!);
  else choose(event.key);
});
// Zoom: the wheel, or a trackpad pinch (which arrives as a wheel event), without scrolling the page.
canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    view.zoomTo(zoomByWheel(view.camera.radius, event.deltaY));
  },
  { passive: false },
);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) setPaused(true);
});
$("pause").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));
$("restart").addEventListener("click", () => choose("r"));
$("retry").addEventListener("click", () => choose("r"));
$("next").addEventListener("click", () => choose("Enter"));
for (const button of document.querySelectorAll(".exit")) button.addEventListener("click", exit);

if (motion) {
  $("overlay-start").addEventListener("click", async () => {
    const allowed = await requestMotionPermission([globalThis.DeviceOrientationEvent as never, globalThis.DeviceMotionEvent as never]);
    if (!allowed) {
      $("start-text").textContent = "Motion access was refused. Allow it for this site in your browser settings, then reload.";
      return;
    }
    motion.recalibrate();
    session.started = true;
  });
  canvas.addEventListener("touchstart", () => motion.tap(), { passive: true });
  $("calibrate").addEventListener("click", () => motion.recalibrate());
}

const overlays = { start: $("overlay-start"), paused: $("overlay-paused"), complete: $("overlay-complete") };
const status = $("status");
const stats = $("stats");
let shown = "";
const showOverlay = () => {
  const overlay = overlayFor(now());
  if (overlay === shown) return;
  shown = overlay;
  for (const [name, element] of Object.entries(overlays)) element.classList.toggle("shown", name === overlay);
  $("buttons").hidden = overlay !== "none";
  if (overlay !== "complete") return;
  const hasNext = level + 1 < LEVELS.length;
  const { title, lines } = completeSummary({
    levelName: LEVELS[level]!.name,
    timeTicks: world.timeTicks,
    falls: world.falls,
    best: progress.best(level),
    newBest,
    hasNext,
  });
  $("complete-title").textContent = title;
  $("complete-lines").replaceChildren(...lines.map((line) => Object.assign(document.createElement("p"), { textContent: line })));
  $("next").hidden = !hasNext;
};

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    if (isRunning(now())) world.step(tick, combineInput(keyboard.read(), motion?.read(), CAMERA_ALPHA));
  },
  onFrame: ({ steps }) => {
    if (isRunning(now())) view.animate(world, steps * STEP_MS);
    showOverlay();
    [status.textContent, stats.textContent] = hudText({
      level,
      levelName: LEVELS[level]!.name,
      levelCount: LEVELS.length,
      phase: world.phase,
      coinsLeft: world.coinsLeft,
      coinCount: world.coins.length,
      timeTicks: world.timeTicks,
      best: progress.best(level),
      controls: motion ? "tilt" : "keys",
    });
  },
}).start();
