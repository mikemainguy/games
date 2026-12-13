// Browser entry point: wiring only. All logic lives in tested modules (sim/*, view/*).
import { Engine, LoadAssetContainerAsync, Scene } from "@babylonjs/core";
import { createFixedStepper } from "@g/core";
import { enablePhysics, initPhysics } from "@g/physics";
import { createGameLoop } from "@g/render";
import "@g/shell/shell.css";
import { createOverlays, fillCard, isPauseKey, numberParam, pauseWhenHidden, screenToWorld, seedParam } from "@g/shell";
import { type World, createWorld } from "../sim/world";
import { ALBUM } from "./album";
import { type ChapterTitle, createChapterTitle } from "./chapterTitle";
import { counterText, createGallery, slideHtml, swipeStep } from "./gallery";
import { type Controls, hintText } from "./hud";
import { glbMonkeys } from "./glbMonkey";
import { createKeyboardInput } from "./keyboard";
import type { MonkeyFactory } from "./monkeyModel";
import { type Session, canTogglePause, isRunning, memorialCard, overlayFor } from "./screens";
import { type Reminisce, createReminisce } from "./reminisce";
import { type Story, createStory } from "./story";
import { createSteering, headingFrom } from "./steering";
import { combineInputs, createTouchInput } from "./touch";
import { createView } from "./view";

const STEP_MS = 1000 / 60;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("game");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const physics = enablePhysics(scene, await initPhysics(), { stepMs: STEP_MS });
// `?monkeys=glb` draws the troop from a rigged GLB instead of primitives (iss-6pxe6hg). The stand-in file is
// licensed for use, not redistribution, so it isn't in git: copy it to public/models/ (see CLAUDE.md).
// Without the file, the primitive macaques stay. Punch uses models/punch-baby.glb when it's there,
// with shell fur (`?fur=off` to compare without).
const loadMonkeys = async (): Promise<MonkeyFactory | undefined> => {
  if (new URLSearchParams(location.search).get("monkeys") !== "glb") return undefined;
  try {
    await import("@babylonjs/loaders/glTF");
    const load = (file: string) => LoadAssetContainerAsync(`${import.meta.env.BASE_URL}models/${file}`, scene);
    const [troop, baby] = await Promise.all([load("stand-in-monkey.glb"), load("punch-baby.glb").catch(() => undefined)]);
    return glbMonkeys(troop, { baby, babyFur: new URLSearchParams(location.search).get("fur") === "off" ? undefined : {} });
  } catch (e) {
    console.warn("[punch] ?monkeys=glb: no stand-in model, drawing the primitive macaques", e);
    return undefined;
  }
};
const view = createView(scene, { canvas, monkeys: await loadMonkeys() });
const keyboard = createKeyboardInput(window);
// `?controls=turn`: Left and Right turn Punch, Up and Down walk him forward and back (steering.ts). Off: keys walk the way they point on screen.
const steering = new URLSearchParams(location.search).get("controls") === "turn" ? createSteering() : undefined;
const controls: Controls = matchMedia("(pointer: coarse)").matches ? "touch" : steering ? "turn" : "keys";
const touch = createTouchInput({ stick: $("stick"), jump: $("jump-btn"), groom: $("groom-btn") });
const knob = $("knob");
const fit = () => {
  engine.resize();
  view.fit(canvas.clientWidth / Math.max(1, canvas.clientHeight));
};
window.addEventListener("resize", fit);
fit();

// `?seed=123` replays one layout (a URL switch, docs/framework/shell.md).
let seed = seedParam(location.search, Math.random);
let world!: World;
let story: Story | undefined;
// `?chapters=1` shows the five chapters' titles as the day moves through them (dec-tq468tk): off by default until they're ready.
const chapters = numberParam(location.search, "chapters", { min: 0, max: 1, integer: true }) === 1;
// `?enclosure=2`: the real Monkey Mountain (dec-8jj0qe6), off until it's ready.
const enclosure = numberParam(location.search, "enclosure", { min: 1, max: 2, integer: true }) === 2 ? 2 : 1;
let chapterTitle: ChapterTitle | undefined;
let reminisce: Reminisce | undefined;
const gallery = createGallery();
const session = { started: false, paused: false };
const now = (): Session => ({ ...session, viewing: gallery.open, phase: world.phase, releasedMs: view.ending.releasedMs });

const newDay = () => {
  world?.dispose();
  story?.dispose();
  reminisce?.dispose();
  gallery.close();
  world = createWorld(scene, physics, { seed: seed++, chapters, enclosure });
  story = createStory(world);
  chapterTitle = chapters ? createChapterTitle() : undefined;
  reminisce = chapters ? createReminisce(world) : undefined;
  session.paused = false;
  view.dress(world);
  steering?.reset(headingFrom(view.camera.alpha)); // facing where the camera looks: in, towards the mountain
  view.steer(steering?.heading);
};
newDay();

const begin = () => {
  session.started = true;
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
$("look-back").hidden = !chapters;
$("share-thoughts").hidden = !chapters; // the "Remember Punch" page (remember/index.html)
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
  else if (event.key === "Enter" && overlayFor(now()) === "memorial") newDay();
});
pauseWhenHidden(document, () => setPaused(true));
$("begin").addEventListener("click", begin);
$("pause").addEventListener("click", () => setPaused(true));
$("resume").addEventListener("click", () => setPaused(false));
for (const id of ["restart", "again"]) $(id).addEventListener("click", newDay);

const overlays = createOverlays({ title: $("overlay-title"), paused: $("overlay-paused"), memorial: $("overlay-memorial") }, [$("buttons")]);
const status = $("status");
const narration = $("narration");
const chapterHeading = $("chapter");
const showOverlay = () => {
  const overlay = overlayFor(now());
  if (overlays.show(overlay) && overlay === "memorial") fillCard(document, $("memorial-title"), $("memorial-lines"), memorialCard());
};

createGameLoop({
  scene,
  stepper: createFixedStepper({ stepMs: STEP_MS }),
  step: (tick) => {
    if (!isRunning(now())) return;
    const onScreen = (keys: ReturnType<typeof keyboard.read>) => screenToWorld(keys, view.camera.alpha);
    if (!steering) return world.step(tick, onScreen(combineInputs(keyboard.read(), touch.read())));
    world.step(tick, combineInputs(steering.step(keyboard.read(), STEP_MS), onScreen(touch.read())));
    view.steer(steering.heading);
  },
  onFrame: () => {
    // Real time, not ticks: the evening and the narration keep their pace however the sim runs.
    const ms = session.started && !session.paused && !gallery.open ? Math.min(100, engine.getDeltaTime()) : 0;
    view.animate(world, ms);
    story?.update(world, ms);
    showOverlay();
    status.textContent = session.started ? hintText(world, controls) : "";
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
