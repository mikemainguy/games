// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import "@g/shell/shell.css";
import { createBest, createOverlays, createSafeStore, fillCard, isPauseKey, pauseWhenHidden, screenToWorld, seedParam } from "@g/shell";
import { type World, createWorld } from "../sim/world";
import { statsText, statusText } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { type Messages, eventMessages } from "./messages";
import { type Session, canTogglePause, isRunning, lostCard, overlayFor, wonCard } from "./screens";
import { createView } from "./view";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const view = createView(scene, { canvas });
const keyboard = createKeyboardInput(window);
const best = createBest(createSafeStore(globalThis.localStorage, "punch"), "best-day-ticks", "lower");
const fit = () => {
  engine.resize();
  view.fit(canvas.clientWidth / Math.max(1, canvas.clientHeight));
};
window.addEventListener("resize", fit);
fit();

// `?seed=123` replays one layout (a URL switch, docs/framework/shell.md).
let seed = seedParam(location.search, Math.random);
let world!: World;
let messages: Messages | undefined;
let newBest = false;
const session = { started: false, paused: false };
const now = (): Session => ({ ...session, phase: world.phase, endingMs: view.ending.ms });

const newDay = () => {
  world?.dispose();
  messages?.dispose();
  world = createWorld(scene, physics, { seed: seed++ });
  messages = eventMessages(world);
  newBest = false;
  session.paused = false;
  world.events.on("won", ({ played }) => {
    newBest = best.offer(played);
  });
  view.dress(world);
};
newDay();

const begin = () => {
  session.started = true;
  canvas.focus();
};
const setPaused = (paused: boolean) => {
  if (canTogglePause(now())) session.paused = paused;
};

window.addEventListener("keydown", (event) => {
  if (!session.started && (event.key === "Enter" || event.key === " ")) begin();
  else if (isPauseKey(event.key)) setPaused(!session.paused);
  else if (event.key.toLowerCase() === "r" && session.started) newDay();
  else if (event.key === "Enter" && (world.phase === "won" || world.phase === "lost")) newDay();
});
pauseWhenHidden(document, () => setPaused(true));
$("begin").addEventListener("click", begin);
$("pause").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));
for (const id of ["restart", "again", "retry"]) $(id).addEventListener("click", newDay);

const overlays = createOverlays(
  { title: $("overlay-title"), paused: $("overlay-paused"), won: $("overlay-won"), lost: $("overlay-lost") },
  [$("buttons")],
);
const status = $("status");
const stats = $("stats");
const showOverlay = () => {
  const overlay = overlayFor(now());
  if (!overlays.show(overlay)) return;
  if (overlay === "won") fillCard(document, $("won-title"), $("won-lines"), wonCard({ played: world.played, best: best.value, newBest }));
  if (overlay === "lost") fillCard(document, $("lost-title"), $("lost-lines"), lostCard({ friends: world.friends, troopSize: world.troop.length }));
};

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    if (isRunning(now())) world.step(tick, screenToWorld(keyboard.read(), view.camera.alpha));
  },
  onFrame: () => {
    // Real time, not ticks: the evening keeps coming after the sim stops at sunset.
    const ms = Math.min(100, engine.getDeltaTime());
    view.animate(world, session.started && !session.paused ? ms : 0);
    messages?.update(ms);
    showOverlay();
    status.textContent = session.started ? statusText(world, messages?.text) : "";
    stats.textContent = session.started ? statsText({ ...world, troopSize: world.troop.length, best: best.value }) : "";
  },
}).start();
