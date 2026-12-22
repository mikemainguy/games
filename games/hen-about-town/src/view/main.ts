// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import "@g/shell/shell.css";
import { createOverlays, fillCard, isPauseKey, pauseWhenHidden, seedParam } from "@g/shell";
import { createGameAudio } from "../audio/babylonAudio";
import { createClucks } from "../audio/clucks";
import { createDualSense } from "../input/dualsense";
import { createEngineSounds } from "../audio/engineSounds";
import { type World, createWorld } from "../sim/world";
import { BUMP_LINES, CHICK_LINES, FEATHER_LINES, joinLines, controlsHint, chicksText, createToasts, crossingText, doneLines, errandText, flapsText } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { BUMP_RUMBLE, mergeKeys, padAction, padKeys, padLook, padUsed } from "./padControls";
import { assets, loadModels } from "./loadModels";
import { createSteering } from "./steering";
import { createTouchKeys } from "./touch";
import { IDLE } from "../sim/input";
import { createVehicleShapes } from "./vehicleModels";
import { createView } from "./view";
import { readSwitches } from "../switches";
import { LEVEL, nextLevelSearch } from "../levels";
import { ITEMS } from "../sim/errands";
import { PLACES, START_FACING } from "../sim/layout";
import { newNeed } from "./glance";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const [models, audio] = await Promise.all([loadModels(scene), createGameAudio(assets)]);
const view = createView(scene, { canvas, models });
const vehicleShape = createVehicleShapes(models.vehicles ?? {}); // each file's collision shell, for the sim's vehicle bodies
// Engines heard from Mabel, panned as the camera faces; silent without the clips (`pnpm assets:pull`).
const engineSounds = audio && createEngineSounds(audio);
const clucks = audio?.clucks && createClucks(audio.clucks);
const keyboard = createKeyboardInput(window);
const pad = createDualSense(); // a PS5 controller (or any standard pad), alongside the keys
let onPad = false; // played on the pad last: its controls in the hint
let menuCross = false; // × started or resumed play: it's no flap till it's let go
const steering = createSteering(START_FACING); // as the day's level has her
const toasts = createToasts();
window.addEventListener("resize", () => engine.resize());
const switches = readSwitches(location.search); // src/settings.ts, or the URL for one run
// On touch screens, an on-screen stick and Flap button: the stick turns and walks her like the pad's left stick.
const touch = matchMedia("(pointer: coarse)").matches ? createTouchKeys({ stick: $("stick"), flap: $("flap-btn") }) : undefined;
document.body.classList.toggle("touch", !!touch);
if (switches.debug) Object.assign(window, { scene, audio, world: () => world }); // for poking at the scene from the console

let seed = seedParam(location.search, Math.random); // `?seed=123` replays one day's traffic (docs/framework/shell.md)
let world!: World;
const session = { started: false, paused: false };
let hintMs = 9000;

/** Neighbours the camera has glided over to today (glance.ts): each is shown once, when first needed. */
let shownToday = new Set<string>();
const showWhere = (index: number | undefined) => {
  const who = index === undefined ? undefined : newNeed(ITEMS[index]!.to, shownToday);
  if (who) view.glanceAt(PLACES[who]!); // their place: a wanderer's moves, and the camera follows
};

const newDay = () => {
  world?.dispose();
  shownToday = new Set();
  world = createWorld(scene, physics, { seed: seed++, vehicleShape });
  view.dress(world);
  steering.reset(START_FACING);
  session.paused = false;
  let bumpLine = 0;
  world.events.on("flap", () => view.hen.flapped());
  world.events.on("bump", ({ at }) => {
    view.puff(at);
    pad.rumble(BUMP_RUMBLE.strong, BUMP_RUMBLE.weak, BUMP_RUMBLE.ms);
    toasts.show(BUMP_LINES[bumpLine++ % BUMP_LINES.length]!, 2200);
  });
  world.events.on("honk", () => toasts.text === "" && toasts.show("Honk!", 900));
  // What's said on a delivery, and on getting the next thing: straight after one, both show together.
  let said = { line: "", at: -Infinity };
  world.events.on("delivered", ({ index }) => {
    said = { line: ITEMS[index]!.deliveryLine, at: performance.now() };
    toasts.show(said.line, 7000);
  });
  world.events.on("featherTaken", () => toasts.show(FEATHER_LINES.taken, 5000));
  world.events.on("featherSpent", () => toasts.show(FEATHER_LINES.spent, 3000));
  world.events.on("pickedUp", ({ index }) => {
    showWhere(index);
    const line = ITEMS[index]!.pickupLine;
    if (!line) toasts.show("Got it. Carry on.", 2000);
    else toasts.show(performance.now() - said.at < 600 ? joinLines(said.line, line) : line, 7000);
  });
  world.events.on("chickJoined", () => toasts.show(CHICK_LINES.joined, 2500));
  world.events.on("chickHome", () => toasts.show(CHICK_LINES.home, 2500));
  world.events.on("chickStrayed", () => toasts.show(CHICK_LINES.strayed, 3000));
  world.events.on("chickBumped", () => toasts.show(CHICK_LINES.bumped, 2500));
};
newDay();

const begin = () => {
  session.started = true;
  showWhere(world.errands.held); // where what she starts with goes
  void audio?.unlock(); // in the click or key that starts play: browsers allow sound only after one
  canvas.focus();
};
const setPaused = (paused: boolean) => {
  if (session.started && world.phase === "playing") session.paused = paused;
};
window.addEventListener("keydown", (event) => {
  onPad = false;
  if (!session.started && event.key === "Enter") begin();
  else if (isPauseKey(event.key)) setPaused(!session.paused);
});
pauseWhenHidden(document, () => setPaused(true));
$("begin").addEventListener("click", begin);
$("pause").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));
// The day's story on its cards (src/levels/). After the end card: the next day (a fresh page, its own level and
// settings), or this one again after the last.
const next = nextLevelSearch(location.search);
$("intro-title").textContent = LEVEL.intro.title;
$("intro-text").textContent = LEVEL.intro.text;
$("again").textContent = next ? "Next day" : "Another day";
const again = () => {
  if (next) location.search = next;
  else newDay();
  canvas.focus();
};
$("again").addEventListener("click", again);

const overlays = createOverlays({ title: $("overlay-title"), paused: $("overlay-paused"), done: $("overlay-done") }, [$("buttons"), $("touch")]);
const [errand, crossing, toast, flaps, chicks, hint] = [$("errand"), $("crossing"), $("toast"), $("flaps"), $("chicks"), $("hint")];
// Dev only (pnpm dev): M opens the town map (view/devMap.ts), and the day waits while it's open.
const devMap = { open: false };
if (import.meta.env.DEV) void import("./devMap").then(({ attachDevMap }) => attachDevMap(devMap, () => world));
const running = () => session.started && !session.paused && !devMap.open && world.phase === "playing";

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    const keys = mergeKeys(mergeKeys(keyboard.read(), padKeys(pad.state, !menuCross)), touch?.read() ?? IDLE);
    if (running() && !view.glancing) world.step(tick, steering.step(keys, STEP_MS));
  },
  onFrame: () => {
    const state = pad.poll();
    onPad ||= padUsed(state);
    const action = padAction(state, { started: session.started, done: world.phase === "done", paused: session.paused });
    menuCross = (menuCross || (!!action && action !== "pause")) && state.held.has("cross");
    if (action === "begin") begin();
    else if (action === "again") again();
    else if (action) setPaused(action === "pause");
    const ms = running() ? Math.min(100, engine.getDeltaTime()) : 0;
    if (state.pressed.has("r3")) view.rig.recentre();
    const look = padLook(state, ms);
    view.rig.look(look.yaw, look.pitch);
    view.animate(world, ms, steering.heading);
    audio?.setRunning(running());
    const feet = world.hen.feet();
    engineSounds?.update(world.vehicles, { x: feet.x, y: feet.y + 0.4, z: feet.z }, view.camera.absoluteRotation, ms / 1000);
    clucks?.update(!!world.hen.tumble, ms / 1000); // angry while she rolls
    toasts.update(ms);
    if (touch) $("knob").style.transform = `translate(${touch.knob.x}px, ${touch.knob.y}px)`;
    hintMs = Math.max(0, hintMs - ms);
    const overlay = !session.started ? "title" : world.phase === "done" ? "done" : session.paused ? "paused" : "none";
    if (overlays.show(overlay) && overlay === "done") fillCard(document, $("done-title"), $("done-lines"), { title: LEVEL.end.title, lines: doneLines(world.bumps) });
    const playing = session.started && world.phase === "playing";
    errand.textContent = playing ? errandText(world.errands, world.chicks, world.hen.feet()) : "";
    crossing.textContent = playing ? crossingText(world.hen.feet(), world.signal) : "";
    flaps.textContent = playing ? flapsText(world.stamina, world.feathers.held !== undefined) : "";
    chicks.textContent = playing ? chicksText(world.chicks) : "";
    toast.textContent = playing ? toasts.text : "";
    toast.style.opacity = String(toasts.opacity);
    hint.textContent = playing && hintMs > 0 ? controlsHint(onPad, !!touch) : "";
  },
}).start();
