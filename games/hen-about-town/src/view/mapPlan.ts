import { LEVEL, type Level, type Spot } from "../levels";
import { treeShape } from "../levels/treeKinds";
import { ITEMS, whereIs } from "../sim/errands";
import { BOUNDS, BOXES, type Box, PLACES, ROADS } from "../sim/layout";
import { KINDS, LANES, xOf } from "../sim/traffic";
import type { World } from "../sim/world";

/**
 * What the dev map draws (dec-v094qmv; view/devMap.ts draws it): the town's fixed parts as areas, the level's
 * placements as labelled marks with their x, z, and where things are now. Plain data, so it's tested without a canvas.
 */
export type AreaKind = Box["kind"] | "road" | "vehicle";
export interface Area {
  kind: AreaKind;
  label?: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export type MarkKind = "start" | "coop" | "character" | "chick" | "feather" | "tree" | "item-from" | "item-to" | "now-hen" | "now-chick" | "now-item" | "now-feather" | "now-wanderer";
export interface Mark {
  kind: MarkKind;
  label: string;
  x: number;
  z: number;
  /** A circle round it (a wanderer's range, a tree's crown), metres. */
  ring?: number;
}

export interface Plan {
  bounds: { x0: number; x1: number; z0: number; z1: number };
  areas: Area[];
  marks: Mark[];
}

/** "(12.5, -3)": a spot as the level file has it, to the 10 cm. */
export const at = (s: { x: number; z: number }) => `(${+s.x.toFixed(1)}, ${+s.z.toFixed(1)})`;

/** What can be pasted into a level file for the point (x, z), to the half metre. */
export const spotText = (x: number, z: number) => `{ x: ${Math.round(x * 2) / 2}, z: ${Math.round(z * 2) / 2} }`;

/** The town and the level's placements: where things start, and where errands go. */
export function levelPlan(level: Level = LEVEL, boxes: readonly Box[] = BOXES): Plan {
  const areas: Area[] = [
    ...ROADS.map((r) => ({ kind: "road" as const, label: r.name, x0: BOUNDS.x0 - 10, x1: BOUNDS.x1 + 10, z0: r.z0, z1: r.z1 })),
    ...boxes.filter((b) => b.kind !== "bound").map((b) => ({ kind: b.kind, label: b.kind === "building" || b.kind === "coop" || b.kind === "pond" ? b.name : undefined, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 })),
  ];
  const named = (s: Spot) => `${at(s)}`;
  const marks: Mark[] = [
    { kind: "start", label: `Mabel's start ${named(level.start)}`, ...level.start },
    { kind: "coop", label: `coop door ${named(level.coop)}`, ...level.coop },
    ...level.characters.map((c): Mark => ({ kind: "character", label: `${c.name} ${named(c.at)}`, ...c.at, ...(c.wander !== undefined && { ring: c.wander }) })),
    ...level.chicks.map((s, i): Mark => ({ kind: "chick", label: `chick ${i + 1} ${named(s)}`, ...s })),
    ...(level.feathers ?? []).map((s, i): Mark => ({ kind: "feather", label: `feather ${i + 1} ${named(s)}`, ...s })),
    ...(level.trees ?? []).map((t): Mark => ({ kind: "tree", label: `${t.kind} ${named(t.at)}`, ...t.at, ring: treeShape(t.kind, t.scale).crown })),
  ];
  for (const item of level.items) {
    const froms = [item.from].flat();
    froms.forEach((s, i) => {
      const which = froms.length > 1 ? ` ${i + 1}?` : "";
      if (typeof s !== "string") marks.push({ kind: "item-from", label: `${item.id}${which} ${named(s)}`, ...s });
      else if (froms.length > 1 && PLACES[s]) marks.push({ kind: "item-from", label: `${item.id}${which} with ${s}`, x: PLACES[s].x, z: PLACES[s].z });
    });
    if (typeof item.to !== "string") marks.push({ kind: "item-to", label: `${item.id} → ${named(item.to)}`, ...item.to });
  }
  return { bounds: BOUNDS, areas, marks };
}

/** Where things are now: Mabel, the chicks, items lying or held, feathers, wanderers, and the traffic. */
export function livePlan(world: World): Plan {
  const feet = world.hen.feet();
  const marks: Mark[] = [{ kind: "now-hen", label: `Mabel ${at(feet)}`, x: feet.x, z: feet.z }];
  world.chicks.forEach((c, i) => marks.push({ kind: "now-chick", label: `chick ${i + 1} (${c.state})`, x: c.x, z: c.z }));
  world.errands.items.forEach((s, i) => {
    if (s.state === "done") return;
    const where = s.state === "carried" ? feet : whereIs(s);
    marks.push({ kind: "now-item", label: `${ITEMS[i]!.id} (${s.state}${s.holder ? `, ${s.holder}` : ""})`, x: where.x, z: where.z });
  });
  world.feathers.list.forEach((f, i) => marks.push({ kind: "now-feather", label: `feather ${i + 1} (${f.state})`, x: f.x, z: f.z }));
  for (const w of world.wanderers) marks.push({ kind: "now-wanderer", label: `${w.id} now ${at(w.at)}`, x: w.at.x, z: w.at.z });
  const areas: Area[] = world.vehicles.map((v) => {
    const k = KINDS[v.kind];
    const [x, z] = [xOf(v), LANES[v.lane]!.z];
    return { kind: "vehicle", x0: x - k.length / 2, x1: x + k.length / 2, z0: z - k.width / 2, z1: z + k.width / 2 };
  });
  return { bounds: BOUNDS, areas, marks };
}

