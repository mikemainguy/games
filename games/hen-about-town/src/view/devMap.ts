// Dev only (pnpm dev, dec-v094qmv): main.ts imports this behind import.meta.env.DEV, so it never ships.
import type { World } from "../sim/world";
import { type Area, type AreaKind, type Mark, type MarkKind, at, levelPlan, livePlan, spotText } from "./mapPlan";

const AREA: Record<AreaKind, string> = {
  road: "#55585e", sidewalk: "#b9b6ae", fence: "#f2f2f2", wall: "#9a958c", hedge: "#3f7a3a", building: "#b07a46",
  coop: "#9c3b2e", pond: "#4f8fbf", bound: "#000", vehicle: "#e0b13a",
};
const MARK: Record<MarkKind, string> = {
  start: "#ffffff", coop: "#ff8a65", character: "#ffd54f", chick: "#fff59d", feather: "#e1bee7", tree: "#9ccc65", "item-from": "#80deea", "item-to": "#26c6da",
  "now-hen": "#ff5252", "now-chick": "#fff176", "now-item": "#00e5ff", "now-feather": "#ce93d8", "now-wanderer": "#ffab40",
};
const LIVE = (k: MarkKind) => k.startsWith("now-");

/**
 * The town map: M toggles it, and main.ts holds the day while it's open. A 2D plan, north up: the fixed town, the
 * level's placements with their x, z (hollow), where things are now (solid), a metre grid. Hover reads x, z;
 * a click copies `{ x, z }` to paste into a level file.
 */
export function attachDevMap(state: { open: boolean }, world: () => World): void {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:50;display:none;cursor:crosshair;background:#2b3a2b";
  document.body.append(canvas);
  const g = canvas.getContext("2d")!;
  let mouse: { x: number; z: number } | undefined;
  let copied = "";
  const plan = levelPlan();
  const { x0, x1, z0, z1 } = plan.bounds;
  let view = { scale: 1, ox: 0, oy: 0 };
  const fit = () => {
    const dpr = devicePixelRatio || 1;
    [canvas.width, canvas.height] = [innerWidth * dpr, innerHeight * dpr];
    const scale = Math.min((innerWidth - 80) / (x1 - x0 + 4), (innerHeight - 80) / (z1 - z0 + 4)) * dpr;
    view = { scale, ox: canvas.width / 2 - ((x0 + x1) / 2) * scale, oy: canvas.height / 2 + ((z0 + z1) / 2) * scale };
  };
  const sx = (x: number) => view.ox + x * view.scale;
  const sy = (z: number) => view.oy - z * view.scale; // north up
  const area = (a: Area) => {
    g.fillStyle = AREA[a.kind];
    g.fillRect(sx(a.x0), sy(a.z1), (a.x1 - a.x0) * view.scale, (a.z1 - a.z0) * view.scale);
    if (a.label && a.kind !== "road") label(a.label, sx((a.x0 + a.x1) / 2), sy((a.z0 + a.z1) / 2), "#fff", "center");
  };
  const label = (text: string, x: number, y: number, colour: string, align: CanvasTextAlign = "left") => {
    g.textAlign = align;
    g.lineWidth = 3 * (devicePixelRatio || 1);
    g.strokeStyle = "rgba(0,0,0,.75)";
    g.strokeText(text, x, y);
    g.fillStyle = colour;
    g.fillText(text, x, y);
  };
  const mark = (m: Mark) => {
    const [x, y, r] = [sx(m.x), sy(m.z), Math.max(3, 0.45 * view.scale)];
    g.strokeStyle = g.fillStyle = MARK[m.kind];
    g.lineWidth = 2 * (devicePixelRatio || 1);
    if (m.ring) {
      g.setLineDash([6, 6]);
      g.beginPath();
      g.arc(x, y, m.ring * view.scale, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
    }
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    if (LIVE(m.kind)) g.fill();
    else g.stroke();
    label(m.label, x + r + 4, y + (LIVE(m.kind) ? 14 : -4) * (devicePixelRatio || 1), MARK[m.kind]);
  };
  const draw = () => {
    if (!state.open) return;
    const dpr = devicePixelRatio || 1;
    g.font = `${11 * dpr}px system-ui, sans-serif`;
    g.fillStyle = "#2b3a2b";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.lineJoin = "round"; // no spikes on the letters' outlines
    const line = (ax: number, ay: number, bx: number, by: number) => {
      g.strokeStyle = "rgba(255,255,255,.08)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
    };
    for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10) {
      line(sx(x), sy(z0), sx(x), sy(z1));
      label(`${x}`, sx(x), sy(z0) + 14 * dpr, "#9aa", "center");
    }
    for (let z = Math.ceil(z0 / 10) * 10; z <= z1; z += 10) {
      line(sx(x0), sy(z), sx(x1), sy(z));
      label(`${z}`, sx(x0) - 6 * dpr, sy(z) + 4 * dpr, "#9aa", "right");
    }
    g.strokeStyle = "#fff";
    g.lineWidth = 1;
    g.strokeRect(sx(x0), sy(z1), (x1 - x0) * view.scale, (z1 - z0) * view.scale);
    const live = livePlan(world());
    for (const a of [...plan.areas, ...live.areas]) area(a);
    for (const m of [...plan.marks, ...live.marks]) mark(m);
    label("Town map (dev) · M closes · hollow: where the level puts things · solid: where they are now · x east, z north · click copies a spot", 16 * dpr, 22 * dpr, "#fff");
    if (mouse) label(`${at(mouse)}  ${copied || "click to copy " + spotText(mouse.x, mouse.z)}`, 16 * dpr, canvas.height - 16 * dpr, "#fff");
    requestAnimationFrame(draw);
  };
  canvas.addEventListener("mousemove", (e) => {
    const dpr = devicePixelRatio || 1;
    mouse = { x: (e.clientX * dpr - view.ox) / view.scale, z: (view.oy - e.clientY * dpr) / view.scale };
    copied = "";
  });
  canvas.addEventListener("click", () => {
    if (!mouse) return;
    const text = spotText(mouse.x, mouse.z);
    void navigator.clipboard?.writeText(text).then(() => (copied = `copied ${text}`));
  });
  addEventListener("resize", fit);
  addEventListener("keydown", (e) => {
    if (e.key !== "m" && e.key !== "M") return;
    state.open = !state.open;
    canvas.style.display = state.open ? "block" : "none";
    if (!state.open) return;
    fit();
    draw();
  });
}
