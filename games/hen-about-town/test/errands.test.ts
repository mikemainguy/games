import { StandardMaterial, TransformNode } from "@babylonjs/core";
import { createRng } from "@g/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { type ItemSpec, LEVEL, levelProblems } from "../src/levels";
import { DELIVER_RADIUS, ITEMS, PICKUP_RADIUS, available, drop, errandStep, errandsDone, startErrands } from "../src/sim/errands";
import { PLACES } from "../src/sim/layout";
import { errandText, findText, joinLines } from "../src/view/hud";
import { createItems } from "../src/view/items";
import type { Looks } from "../src/view/looks";
import { errandTargets } from "../src/view/markers";

const item = (over: Partial<ItemSpec> & Pick<ItemSpec, "id" | "from" | "to">): ItemSpec => ({
  kind: "letter",
  name: `the ${over.id}`,
  deliver: `Take the ${over.id} along.`,
  deliveryLine: "Thanks!",
  ...over,
});
const far = { x: 50, y: 0, z: -40 };

describe("day 1's items", () => {
  it("run in order: the letter to Barnaby, his seed to Gertrude, his megaphone back; Corvin's can to Billy; the mug, found, home", () => {
    const e = startErrands(createRng(1));
    expect(e).toMatchObject({ held: 0, carrying: true });
    expect(errandText(e, [], far)).toBe(ITEMS[0]!.deliver);
    expect(errandTargets(e)).toEqual([PLACES.barnaby]);
    expect(errandStep(e, far)).toBeUndefined();
    expect(errandStep(e, PLACES.barnaby!)).toEqual({ type: "delivered", index: 0 });
    expect(errandStep(e, PLACES.barnaby!)).toEqual({ type: "pickedUp", index: 1, item: "seed" }); // he hands over the seed
    expect(available(e, 2)).toBe(false); // Gertrude keeps the megaphone till she has the seed
    expect(errandStep(e, PLACES.gertrude!)).toEqual({ type: "delivered", index: 1 });
    expect(errandStep(e, PLACES.gertrude!)).toEqual({ type: "pickedUp", index: 2, item: "megaphone" });
    expect(errandStep(e, PLACES.barnaby!)).toEqual({ type: "delivered", index: 2 });
    expect(errandStep(e, PLACES.corvin!)).toEqual({ type: "pickedUp", index: 3, item: "can" });
    expect(errandStep(e, PLACES.billy!)).toEqual({ type: "delivered", index: 3 });
    const mug = e.items[4]!.at!;
    expect(errandText(e, [], far)).toBe(ITEMS[4]!.find);
    expect(errandStep(e, mug)).toEqual({ type: "pickedUp", index: 4, item: "mug" });
    expect(errandStep(e, PLACES.coop)).toEqual({ type: "delivered", index: 4 });
    expect(errandsDone(e)).toBe(true);
    expect(errandStep(e, PLACES.coop)).toBeUndefined();
  });

  it("drop on a bump, and are picked up again where they fell", () => {
    const e = startErrands(createRng(1));
    const at = { x: 3, y: 0, z: -1 };
    drop(e, at);
    drop(e, far); // nothing more to drop
    expect(e).toMatchObject({ carrying: false, held: undefined });
    expect(e.items[0]).toEqual({ state: "lying", at });
    expect(errandText(e, [], far)).toBe("You dropped the letter! Go back for it.");
    expect(errandTargets(e)).toEqual([at, PLACES.corvin, e.items[4]!.at]); // and the can and the mug, out from the start
    expect(errandStep(e, PLACES.barnaby!)).toBeUndefined(); // empty-handed: nothing to hand over
    expect(errandStep(e, { ...at, y: 2 })).toBeUndefined(); // flying over it
    expect(errandStep(e, { ...at, x: at.x + PICKUP_RADIUS * 0.9 })).toEqual({ type: "pickedUp", index: 0, item: "letter" });
  });
});

describe("items a level places", () => {
  const spots = [{ x: 10, z: -10 }, { x: 20, z: -10 }, { x: 30, z: -10 }];
  const items = [
    item({ id: "gift", from: "barnaby", to: { x: 0, z: -20 }, find: "Collect Barnaby's gift." }),
    item({ id: "stray", kind: "can", from: spots, to: "gertrude" }),
    item({ id: "found", kind: "seed", from: { x: -30, z: -10 }, to: "coop", after: "gift" }),
  ];

  it("start where they say, a listed spot picked by the day's seed", () => {
    const picks = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => startErrands(createRng(seed), items).items[1]!.at!.x));
    expect([...picks].every((x) => [10, 20, 30].includes(x))).toBe(true);
    expect(picks.size).toBeGreaterThan(1);
    expect(startErrands(createRng(4), items).items[1]).toEqual(startErrands(createRng(4), items).items[1]); // the same seed, the same spot
    const e = startErrands(createRng(1), items);
    expect(e).toMatchObject({ held: undefined, carrying: false });
    expect(e.items[0]).toEqual({ state: "waiting", holder: "barnaby" });
    expect(e.items[2]).toMatchObject({ state: "waiting", at: { x: -30, z: -10 } });
  });

  it("are all out at once, in any order, one in her beak at a time; a held-back one waits", () => {
    const e = startErrands(createRng(1), items);
    const stray = e.items[1]!.at!;
    expect(errandTargets(e, items)).toEqual([PLACES.barnaby, stray]); // "found" waits for the gift
    expect(errandText(e, [], { ...stray, x: stray.x + 3 }, items)).toBe("Find the stray. (1 more to find)"); // the nearest
    expect(errandText(e, [], PLACES.barnaby!, items)).toBe("Collect Barnaby's gift. (1 more to find)");
    expect(errandStep(e, stray, items)).toEqual({ type: "pickedUp", index: 1, item: "can" });
    expect(errandStep(e, PLACES.barnaby!, items)).toBeUndefined(); // her beak's full
    expect(errandText(e, [], stray, items)).toBe("Take the stray along.");
    expect(errandStep(e, PLACES.gertrude!, items)).toEqual({ type: "delivered", index: 1 });
    expect(errandStep(e, PLACES.barnaby!, items)).toEqual({ type: "pickedUp", index: 0, item: "letter" });
    expect(errandTargets(e, items)).toEqual([{ x: 0, y: 0, z: -20 }]);
    expect(errandStep(e, { x: 0, y: 0, z: -20 + DELIVER_RADIUS * 0.9 }, items)).toEqual({ type: "delivered", index: 0 });
    expect(e.items[0]).toEqual({ state: "done", at: { x: 0, y: 0, z: -20 } }); // put down there, and it stays
    expect(available(e, 2, items)).toBe(true); // the gift's delivered: "found" is out now
    expect(errandText(e, [], far, items)).toBe("Find the found.");
    expect(errandStep(e, { x: -30, y: 0, z: -10 }, items)).toMatchObject({ type: "pickedUp", index: 2 });
    expect(errandStep(e, PLACES.coop, items)).toEqual({ type: "delivered", index: 2 });
    expect(errandsDone(e)).toBe(true);
  });

  it("are said together when one's handed over on a delivery, the speaker once", () => {
    expect(joinLines("Barnaby: “Hello.”", "Barnaby: “Take this.”")).toBe("Barnaby: “Hello.” “Take this.”");
    expect(joinLines("Home at last.", "Gertrude: “Pie!”")).toBe("Home at last. Gertrude: “Pie!”");
  });

  it("say where to find them by default: from who has it, or just find it", () => {
    expect(findText(item({ id: "x", from: "gertrude", to: "coop" }))).toBe("Fetch the x from Gertrude.");
    expect(findText(item({ id: "x", from: "coop", to: "barnaby" }))).toBe("Fetch the x from your coop.");
    expect(findText(item({ id: "x", from: spots, to: "coop" }))).toBe("Find the x.");
  });

  it("are drawn in her beak, lying where they wait or fell, resting where delivered, and not while a neighbour has them", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const looks = { paint: (name: string) => new StandardMaterial(name, scene) } as unknown as Looks;
    const view = createItems(scene, looks, items.map((i) => i.kind));
    const beak = new TransformNode("beak", scene);
    const node = (i: number) => scene.getTransformNodeByName(`item ${i} ${items[i]!.kind}`)!;
    const e = startErrands(createRng(1), items);
    view.update(e, beak, 16);
    expect([0, 1, 2].map((i) => node(i).isEnabled(false))).toEqual([false, true, true]);
    e.items[1] = { state: "carried" };
    e.items[0] = { state: "done", at: { x: 0, y: 0, z: -20 } };
    view.update(e, beak, 16);
    expect(node(1).parent).toBe(beak);
    expect(node(0).position.y).toBe(0); // at rest
    view.dispose();
    dispose();
  });
});

describe("an item that starts with someone or somewhere", () => {
  const spec: ItemSpec = { id: "hat", kind: "mug", name: "the hat", from: ["corvin", { x: 6, z: -30 }, "coop"], to: "barnaby", deliver: "Take the hat to Barnaby.", deliveryLine: "Thanks." };

  it("is with one of them each day, picked by the seed: a spot or a character, mixed", () => {
    const starts = new Set(Array.from({ length: 40 }, (_, seed) => JSON.stringify(startErrands(createRng(seed), [spec]).items[0])));
    expect(starts).toEqual(new Set([JSON.stringify({ state: "waiting", holder: "corvin" }), JSON.stringify({ state: "waiting", holder: "coop" }), JSON.stringify({ state: "waiting", at: { x: 6, y: 0, z: -30 } })]));
    expect(startErrands(createRng(5), [spec])).toEqual(startErrands(createRng(5), [spec]));
  });

  it("says to fetch it from whoever has it today, or to find it", () => {
    expect(findText(spec, "corvin")).toBe("Fetch the hat from Corvin.");
    expect(findText(spec, "coop")).toBe("Fetch the hat from your coop.");
    expect(findText(spec)).toBe("Find the hat.");
  });

  it("is checked: everyone in the list is someone, and \"mabel\" isn't one of them", () => {
    const level = { ...LEVEL, items: [{ ...spec, from: ["corvin", "nobody", "mabel"] }] };
    expect(levelProblems(level)).toEqual(expect.arrayContaining([`hat starts with "nobody", but no character has that id`, `hat can't start in Mabel's beak only on some days: "mabel" goes on its own`]));
    expect(levelProblems({ ...LEVEL, items: [spec] })).toEqual([]);
  });
});
