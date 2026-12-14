// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, Scene } from "@babylonjs/core";
import { type GameSound, createGameSound, createMusic } from "@g/audio";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import "@g/shell/shell.css";
import { createOverlays, fillCard, isPauseKey, pauseWhenHidden, screenToWorld, seedParam } from "@g/shell";
import { createDirector } from "../sim/director";
import { type World, createWorld } from "../sim/world";
import { ALBUM } from "./album";
import { type ChapterTitle, createChapterTitle } from "./chapterTitle";
import { counterText, createGallery, slideHtml, swipeStep } from "./gallery";
import { type Controls, hintText } from "./hud";
import { createKeyboardInput } from "./keyboard";
import { assets, loadMonkeys, loadMountain, loadPlush } from "./loadModels";
import { type Session, canTogglePause, isRunning, memorialCard, overlayFor } from "./screens";
import { type Reminisce, createReminisce } from "./reminisce";
import { type Story, createStory } from "./story";
import { createMountainModel } from "./mountainModel";
import { createSteering, headingFrom } from "./steering";
import { combineInputs, createTouchInput } from "./touch";
import { createView } from "./view";
import { chain, overlook } from "./cameraRig";
import { deviceStore, rememberStoryTold, visitMode } from "./visit";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
const view = createView(scene, { canvas, monkeys: await loadMonkeys(scene), plush: await loadPlush(scene), offeringsAlways: () => mode === "free" });
const keyboard = createKeyboardInput(window);
// Keys: Left and Right turn Punch, Up and Down walk him forward and back (steering.ts). Touch: the stick walks the way it points on screen.
const coarse = matchMedia("(pointer: coarse)").matches;
const steering = coarse ? undefined : createSteering();
const controls: Controls = coarse ? "touch" : "turn";
const touch = createTouchInput({ stick: $("stick"), jump: $("jump-btn"), groom: $("groom-btn") });
const knob = $("knob");
const fit = () => {
  engine.resize();
  view.fit(canvas.clientWidth / Math.max(1, canvas.clientHeight));
};
window.addEventListener("resize", fit);
fit();

let seed = seedParam(location.search, Math.random); // `?seed=123` replays one layout (docs/framework/shell.md)
let world!: World;
let story: Story | undefined;
// A first visit plays Punch's story in five chapters; after it, free play (dec-xy9rrg6). `?story=1` or `?story=0` chooses.
let mode = visitMode(location.search, deviceStore());
let director = createDirector(); // Punch, acting out his story
let rise = 0; // 0–1: how far the camera has risen to look over the enclosure for the story's opening
const mountainGlb = await loadMountain(scene); // Monkey Mountain (dec-8jj0qe6), its sculpted look from R2
const mountain = mountainGlb && createMountainModel(scene, mountainGlb);
// Looking down over the enclosure for the opening, then over the pit wall, without taking the player's angles.
view.rig.nudge = chain((w) => overlook(rise)(w), mountain?.nudge(view.camera));
let [chapterTitle, reminisce]: [ChapterTitle | undefined, Reminisce | undefined] = [undefined, undefined];
const gallery = createGallery();
const session = { started: false, paused: false };
const now = (): Session => ({ ...session, viewing: gallery.open, phase: world.phase, releasedMs: view.ending.releasedMs });

const newDay = () => {
  world?.dispose();
  story?.dispose();
  reminisce?.dispose();
  gallery.close();
  world = createWorld(scene, physics, { seed: seed++, chapters: mode === "story", enclosure: 2 });
  story = createStory(world, mode);
  chapterTitle = mode === "story" ? createChapterTitle() : undefined;
  reminisce = mode === "story" ? undefined : createReminisce(world, ALBUM, false); // the story only listens: the album waits for its end
  director = createDirector();
  document.body.classList.toggle("story", mode === "story");
  if (mode === "story") view.camera.detachControl(); // the story turns no camera: it only listens for clicks
  else view.camera.attachControl(canvas, true);
  $("replay-story").hidden = mode === "story";
  session.paused = false;
  view.dress(world);
  mountain?.dress(world);
  steering?.reset(headingFrom(view.camera.alpha)); // facing where the camera looks: in, towards the mountain
  view.steer(steering?.heading);
};
newDay();

// Punch's theme behind the day (the user's own, @g/audio), loaded without holding up the start; silent without
// it (`pnpm assets:pull punch`). Started by the start button, or the next key or click if it's still loading then.
let sound: GameSound | undefined;
const THEME = "theme.mp3";
if (assets.has(THEME)) {
  void createGameSound().then(async (made) => {
    const music = made && (await createMusic(made.engine, assets.url(THEME)));
    if (!made || !music) return;
    made.whenUnlocked(() => music.play());
    sound = made;
    if (session.started) void sound.unlock();
  });
}
if (new URLSearchParams(location.search).has("debug")) Object.assign(window, { scene, sound: () => sound }); // for poking at from the console

const begin = () => {
  session.started = true;
  void sound?.unlock(); // in the click or key that starts play: browsers allow sound only after one
  canvas.focus();
};
const setPaused = (paused: boolean) => {
  if (canTogglePause(now())) session.paused = paused;
};

// The album's slideshow: opened from the "Remember" prompt (R) or the memorial card; the day holds still under it.
const openAlbum = (items: Parameters<typeof gallery.show>[0]) => {
  gallery.show(items);
  $("close-gallery").focus();
};
const closeAlbum = () => {
  gallery.close();
  canvas.focus();
};
window.addEventListener(
  "keydown",
  (event) => {
    if (!gallery.open) {
      if (session.started && (event.key === "r" || event.key === "R") && reminisce && reminisce.offer.length > 0) openAlbum(reminisce.take());
      return;
    }
    if (event.key === "ArrowRight") gallery.next();
    else if (event.key === "ArrowLeft") gallery.previous();
    else if (event.key === "Escape") closeAlbum();
    event.stopImmediatePropagation(); // nothing else hears keys while the album is open
  },
  { capture: true },
);
$("remember").addEventListener("click", () => reminisce && openAlbum(reminisce.take()));
$("look-back").addEventListener("click", () => openAlbum(ALBUM));
canvas.addEventListener("click", () => mode === "story" && story?.advance()); // the story's one control: on to the next line
$("close-gallery").addEventListener("click", closeAlbum);
$("next").addEventListener("click", () => gallery.next());
$("previous").addEventListener("click", () => gallery.previous());
let swipeFrom = 0;
$("slide").addEventListener("pointerdown", (e) => (swipeFrom = e.clientX));
$("slide").addEventListener("pointerup", (e) => gallery.go(gallery.index + swipeStep(e.clientX - swipeFrom)));
const galleryBox = $("gallery");
const slide = $("slide");
const counter = $("counter");
const remember = $<HTMLButtonElement>("remember");
let shownSlide = "";
const drawAlbum = () => {
  galleryBox.classList.toggle("shown", gallery.open);
  const key = gallery.open ? `${gallery.index}:${gallery.current?.src}` : "";
  if (key !== shownSlide) {
    shownSlide = key;
    slide.innerHTML = gallery.current ? slideHtml(gallery.current, import.meta.env.BASE_URL) : ""; // replacing it stops a playing video
    counter.textContent = counterText(gallery);
  }
  const offered = session.started && !gallery.open && (reminisce?.offer.length ?? 0) > 0;
  remember.hidden = !offered;
  remember.textContent = `✦ ${reminisce?.label ?? "Remember"}`;
  remember.style.opacity = String(offered ? reminisce!.opacity : 0);
};

window.addEventListener("keydown", (event) => {
  if (!session.started && (event.key === "Enter" || event.key === " ")) begin();
  else if (isPauseKey(event.key)) setPaused(!session.paused);
  else if (mode === "story" && (event.key === "Enter" || event.key === " ") && overlayFor(now()) === "none") story?.advance();
  else if (event.key === "Enter" && overlayFor(now()) === "memorial") newDay();
});
pauseWhenHidden(document, () => setPaused(true));
$("begin").addEventListener("click", begin);
$("replay-story").addEventListener("click", () => [(mode = "story"), newDay(), begin()]);
$("pause").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));
for (const id of ["restart", "again"]) $(id).addEventListener("click", newDay);

const overlays = createOverlays({ title: $("overlay-title"), paused: $("overlay-paused"), memorial: $("overlay-memorial") }, [$("buttons")]);
const status = $("status");
const narration = $("narration");
const chapterHeading = $("chapter");
const showOverlay = () => {
  const overlay = overlayFor(now());
  if (!overlays.show(overlay) || overlay !== "memorial") return;
  fillCard(document, $("memorial-title"), $("memorial-lines"), memorialCard());
  if (mode === "story") rememberStoryTold(deviceStore()); // told to the end: free play from here on, and next visit
  mode = "free";
};

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    if (!isRunning(now())) return;
    const onScreen = (keys: ReturnType<typeof keyboard.read>) => screenToWorld(keys, view.camera.alpha);
    if (mode === "story") world.step(tick, director(tick, world, story?.quiet ?? true)); // he acts out his story
    else if (!steering) world.step(tick, onScreen(combineInputs(keyboard.read(), touch.read())));
    else world.step(tick, combineInputs(steering.step(keyboard.read(), STEP_MS), onScreen(touch.read())));
    view.steer(mode === "story" ? director.heading : steering?.heading, mode !== "story"); // in the story the camera stays put
  },
  onFrame: () => {
    // Real time, not ticks: the evening and the narration keep their pace however the sim runs.
    const ms = session.started && !session.paused && !gallery.open ? Math.min(100, engine.getDeltaTime()) : 0;
    sound?.setRunning(session.started && !session.paused); // the music plays on under the album
    rise = Math.max(0, Math.min(1, rise + (story?.opening ? ms : -ms) / 2500));
    view.animate(world, ms);
    mountain?.update(view.ending.dusk, view.camera);
    story?.update(world, ms);
    showOverlay();
    status.textContent = session.started && !story?.opening ? hintText(world, controls) : "";
    knob.style.transform = `translate(${touch.knob.x}px, ${touch.knob.y}px)`;
    narration.textContent = session.started ? (story?.current?.text ?? "") : "";
    narration.style.opacity = String(story?.opacity ?? 0);
    if (chapterTitle && session.started) chapterTitle.update(world.chapter, ms);
    chapterHeading.textContent = chapterTitle?.text ?? "";
    chapterHeading.style.opacity = String(chapterTitle?.opacity ?? 0);
    reminisce?.update(ms);
    drawAlbum();
  },
}).start();
