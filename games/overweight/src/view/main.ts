// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createAssets, tryLoadMesh } from "@g/assets";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import "@g/shell/shell.css";
import { createBest, createOverlays, createSafeStore, fillCard, isPauseKey, pauseWhenHidden, seedParam } from "@g/shell";
import manifest from "../../assets.manifest.json";
import type { RoomId } from "../sim/room";
import { type World, createWorld } from "../sim/world";
import { carryText, clockFace, statusText, wonLines } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { createView } from "./view";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
// `?elf=glb` draws the rigged elf (art/elf.blend, exported to elf.glb and served from R2); without the file it's the primitive elf.
const elfFile = new URLSearchParams(location.search).get("elf") === "glb" ? await tryLoadMesh(scene, createAssets(manifest), "elf.glb") : undefined;
// `?look=new` dresses the rooms as the toy workshop (dec-9s71jy8); without it, flat colours.
const look = new URLSearchParams(location.search).get("look") === "new" ? "workshop" : undefined;
const props = look ? await tryLoadMesh(scene, createAssets(manifest), "props.glb") : undefined;
const view = createView(scene, { elf: elfFile, look, props });
const keyboard = createKeyboardInput(window);
window.addEventListener("resize", () => engine.resize());
const best = createBest(createSafeStore(globalThis.localStorage, "overweight"), "best", "lower");

// `?seed=123` replays one layout; `?room=cocoa` starts in that room (switches, docs/framework/shell.md).
const seed = seedParam(location.search, Math.random);
const startRoom = (new URLSearchParams(location.search).get("room") ?? undefined) as RoomId | undefined;
let world: World;
let started = false;
let paused = false;
const overlays = createOverlays({ title: $("overlay-title"), paused: $("overlay-paused"), won: $("overlay-won") }, [$("buttons")]);

const newGame = () => {
  world?.dispose();
  world = createWorld(scene, physics, { seed, room: startRoom });
  view.watch(world);
  world.events.on("won", ({ seconds, wraps }) => {
    const whole = Math.max(1, Math.round(seconds));
    const isBest = best.offer(whole);
    fillCard(document, $("won-title"), $("won-lines"), { title: "The sleigh's away!", lines: wonLines(whole, wraps, best.value, isBest) });
  });
};
newGame();

const begin = () => {
  started = true;
  paused = false;
};
pauseWhenHidden(document, () => (paused = true));
$("start").addEventListener("click", begin);
$("pause").addEventListener("click", () => (paused = true));
$("resume").addEventListener("click", () => (paused = false));
$("again").addEventListener("click", () => {
  newGame();
  begin();
});
window.addEventListener("keydown", (event) => {
  if (!started) {
    if (event.key === "Enter" || event.key === " ") begin();
    return;
  }
  if (isPauseKey(event.key)) paused = !paused;
  else if (event.key.toLowerCase() === "r" && !paused) {
    if (world.phase === "won") newGame();
    else world.restartRoom();
  }
});

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    if (started && !paused && world.phase !== "won") world.step(tick, keyboard.read());
  },
  onFrame: () => {
    overlays.show(!started ? "title" : world.phase === "won" ? "won" : paused ? "paused" : "none");
    view.frame(world, performance.now() / 1000);
    $("room").textContent = `${world.index + 1}. ${world.room.title}`;
    $("clock").textContent = clockFace(world);
    $("clock").classList.toggle("late", world.secondsLeft < 20);
    $("hint").textContent = world.room.hint;
    $("carry").textContent = world.phase === "playing" ? carryText(world) : "";
    $("status").textContent = statusText(world.phase);
  },
}).start();
