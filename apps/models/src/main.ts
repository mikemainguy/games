// Browser entry point: wiring only (DOM, real Engine, file loading). The logic is in tested modules.
import "@babylonjs/loaders/glTF";
import {
  type AssetContainer,
  ArcRotateCamera,
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  HemisphericLight,
  ImportAnimationsAsync,
  LoadAssetContainerAsync,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";
import { type BoneLines, boneNodes, createBoneLines } from "./bones";
import { type Bounds, clipInfo, count, describeModel, measure } from "./inspect";
import { type Player, createPlayer } from "./player";

const $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!;
const canvas = $<HTMLCanvasElement>("#view");
const status = $("#status");
const stats = $("#stats");
const clips = $("#clips");
const speed = $<HTMLInputElement>("#speed");
const loop = $<HTMLInputElement>("#loop");
const bonesBox = $<HTMLInputElement>("#bones");
const wire = $<HTMLInputElement>("#wire");

const engine = new Engine(canvas, true);
const scene = new Scene(engine);
scene.clearColor = new Color4(0.06, 0.07, 0.1, 1);
const camera = new ArcRotateCamera("camera", Math.PI / 2, 1.25, 4, Vector3.Zero(), scene);
camera.wheelDeltaPercentage = 0.02;
camera.minZ = 0.01;
camera.attachControl(canvas, true);
new HemisphericLight("sky", new Vector3(0, 1, 0), scene).intensity = 0.7;
new DirectionalLight("sun", new Vector3(-1, -2, -1.5), scene).intensity = 1.6;
const ground = MeshBuilder.CreateGround("ground", { width: 1, height: 1 }, scene);
const groundMat = new StandardMaterial("ground", scene);
groundMat.diffuseColor = new Color3(0.2, 0.24, 0.3);
groundMat.specularColor = Color3.Black();
ground.material = groundMat;
engine.runRenderLoop(() => scene.render());
window.addEventListener("resize", () => engine.resize());

let model: AssetContainer | null = null;
let player: Player | null = null;
let bones: BoneLines | null = null;

/** Points the camera at the whole model, in its current pose, and sizes the ground under it. */
function frame(): void {
  if (!model) return;
  const b = measure(model);
  ground.scaling.set(b.radius * 6, 1, b.radius * 6);
  ground.position.set(b.center.x, b.min.y, b.center.z);
  camera.setTarget(b.center);
  camera.radius = b.radius * 2.8;
  camera.lowerRadiusLimit = b.radius * 0.2;
  camera.upperRadiusLimit = b.radius * 20;
}

function showStats(container: AssetContainer, bounds: Bounds): void {
  const s = describeModel(container);
  const size = bounds.max.subtract(bounds.min);
  const rows: [string, string][] = [
    ["Triangles", count(s.triangles)],
    ["Vertices", count(s.vertices)],
    ["Meshes", count(s.meshes)],
    ["Bones", count(s.bones)],
    ["Nodes", count(s.nodes)],
    ["Materials", count(s.materials)],
    ["Textures", count(s.textures)],
    ["Size", `${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)}`],
  ];
  stats.replaceChildren(
    ...rows.flatMap(([k, v]) => {
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      return [dt, dd];
    }),
  );
}

function showClips(): void {
  const groups = scene.animationGroups;
  player?.stop();
  player = createPlayer(groups);
  player.speed = Number(speed.value);
  player.loop = loop.checked;
  clips.replaceChildren();
  if (groups.length === 0) clips.textContent = "None";
  for (const g of groups) {
    const info = clipInfo(g);
    const button = document.createElement("button");
    button.title = info.name;
    button.append(info.name, " ");
    const len = document.createElement("small");
    len.textContent = `${info.seconds.toFixed(1)} s`;
    button.append(len);
    button.addEventListener("click", () => {
      player!.play(g.name);
      for (const b of clips.querySelectorAll("button")) b.classList.toggle("on", b === button);
    });
    clips.append(button);
  }
  clips.querySelector("button")?.click();
}

async function open(source: File | string, label: string): Promise<void> {
  status.textContent = `Loading ${label}…`;
  try {
    const container = await LoadAssetContainerAsync(source, scene, { pluginExtension: pluginFor(label) });
    bones?.dispose();
    model?.dispose();
    model = container;
    container.addAllToScene();
    bones = createBoneLines(scene, boneNodes(container));
    // A file with no mesh (animation clips only) shows its bones, or there'd be nothing to see.
    const solid = describeModel(container).meshes > 0;
    bonesBox.checked = bonesBox.checked || !solid;
    bones.visible = bonesBox.checked;
    applyWireframe();
    showStats(container, measure(container));
    showClips();
    // Frame once the first clip has posed the model: a clip can move it a long way from its rest pose.
    scene.onAfterRenderObservable.addOnce(frame);
    status.textContent = `${label}${solid ? "" : " (no mesh: showing bones)"}`;
  } catch (e) {
    status.textContent = `Couldn't open ${label}: ${e instanceof Error ? e.message : String(e)}`;
  }
}

async function addAnimations(files: File[]): Promise<void> {
  if (!model) {
    status.textContent = "Open a model first, then add animations to it.";
    return;
  }
  for (const file of files) {
    status.textContent = `Adding animations from ${file.name}…`;
    try {
      const before = scene.animationGroups.length;
      await ImportAnimationsAsync(file, scene, { pluginExtension: pluginFor(file.name), overwriteAnimations: false });
      // Tripo names every retarget clip the same way; name the new ones after their file instead.
      for (const g of scene.animationGroups.slice(before)) if (scene.animationGroups.length - before === 1) g.name = file.name;
      status.textContent = `Added ${scene.animationGroups.length - before} from ${file.name}`;
    } catch (e) {
      status.textContent = `Couldn't add ${file.name}: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  showClips();
}

function pluginFor(name: string): string {
  return name.toLowerCase().split("?")[0]!.endsWith(".gltf") ? ".gltf" : ".glb";
}

function applyWireframe(): void {
  for (const m of model?.materials ?? []) m.wireframe = wire.checked;
}

$<HTMLInputElement>("#open").addEventListener("change", (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) void open(file, file.name);
});
$<HTMLInputElement>("#add").addEventListener("change", (e) => {
  void addAnimations([...((e.target as HTMLInputElement).files ?? [])]);
});
speed.addEventListener("input", () => {
  if (player) player.speed = Number(speed.value);
  $("#speedValue").textContent = `${Number(speed.value).toFixed(2)}×`;
});
loop.addEventListener("change", () => {
  if (player) player.loop = loop.checked;
});
bonesBox.addEventListener("change", () => {
  if (bones) bones.visible = bonesBox.checked;
});
wire.addEventListener("change", applyWireframe);
$("#frame").addEventListener("click", frame);
window.addEventListener("keydown", (e) => {
  if (e.key === "f" && !(e.target instanceof HTMLInputElement)) frame();
});

// Drag and drop: the first file opens; with a model open, Shift-drop adds its animations instead.
window.addEventListener("dragover", (e) => {
  e.preventDefault();
  document.body.classList.add("dragging");
});
window.addEventListener("dragleave", () => document.body.classList.remove("dragging"));
window.addEventListener("drop", (e) => {
  e.preventDefault();
  document.body.classList.remove("dragging");
  const files = [...(e.dataTransfer?.files ?? [])];
  if (files.length === 0) return;
  if (e.shiftKey && model) void addAnimations(files);
  else void open(files[0]!, files[0]!.name);
});

const url = new URLSearchParams(location.search).get("url");
if (url) void open(url, url);

// For poking at the model from the browser console.
Object.assign(window, { viewer: { scene, camera, get model() { return model; }, get player() { return player; } } });
