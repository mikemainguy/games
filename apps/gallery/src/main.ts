// Browser entry point: wiring only (DOM, real Engine). The scene is built by tested modules.
import { ArcRotateCamera, Engine, Scene, Vector3 } from "@babylonjs/core";
import { PRESETS, type PresetName } from "@g/materials";
import { createGallery } from "./gallery";

const canvas = document.querySelector<HTMLCanvasElement>("#view")!;
const list = document.querySelector<HTMLElement>("#list")!;
const status = document.querySelector<HTMLElement>("#status")!;
const about = document.querySelector<HTMLElement>("#about")!;
const seedInput = document.querySelector<HTMLInputElement>("#seed")!;

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
const camera = new ArcRotateCamera("camera", -Math.PI / 2, 1.05, 26, Vector3.Zero(), scene);
camera.lowerRadiusLimit = 2.5;
camera.upperRadiusLimit = 60;
camera.wheelPrecision = 20;
camera.attachControl(canvas, true);

const gallery = createGallery(scene);
// For poking at materials from the browser console: window.gallery.scene.getMaterialByName(...)
Object.assign(window, { gallery: { scene, camera, ...gallery } });
engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());

let family = "";
for (const slot of gallery.slots) {
  if (slot.family !== family) {
    family = slot.family;
    const h = document.createElement("h2");
    h.textContent = family;
    list.append(h);
  }
  const button = document.createElement("button");
  button.textContent = slot.name;
  button.addEventListener("click", () => {
    camera.setTarget(gallery.focusOf(slot.name));
    camera.radius = 5;
    about.textContent = PRESETS[slot.name].description;
  });
  list.append(button);
}
document.querySelector("#overview")!.addEventListener("click", () => {
  camera.setTarget(Vector3.Zero());
  camera.radius = 26;
  about.textContent = "";
});

/** Generates presets one per frame, so the page stays responsive and shows progress. */
async function buildAll(seed: number): Promise<void> {
  const names = gallery.slots.map((s) => s.name);
  for (const [i, name] of names.entries()) {
    status.textContent = `Generating ${i + 1}/${names.length}: ${name}…`;
    await new Promise(requestAnimationFrame);
    const t = performance.now();
    gallery.build(name as PresetName, seed);
    console.debug(`[materials] ${name} ${(performance.now() - t).toFixed(0)} ms`);
  }
  status.textContent = `Seed ${seed}: ${names.length} materials`;
}

document.querySelector("#reseed")!.addEventListener("click", () => {
  void buildAll(Number(seedInput.value) || 1);
});
void buildAll(Number(seedInput.value) || 1);
