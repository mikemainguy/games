import { StandardMaterial } from "@babylonjs/core";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { LEVEL, LEVELS, type Level, levelNumber, levelProblems, nextLevelSearch, withOverrides } from "../src/levels";
import { level1 } from "../src/levels/level-1";
import { SETTINGS } from "../src/settings";
import { CHICK_SPOTS, CURB, PLACES, START, START_FACING } from "../src/sim/layout";
import type { Looks } from "../src/view/looks";
import { createNeighbours } from "../src/view/neighbours";

describe("levels", () => {
  it("plays day 1 in tests, its places standing on the town", () => {
    expect(LEVEL).toBe(level1);
    expect(LEVELS[0]).toBe(level1);
    expect(levelProblems(level1)).toEqual([]);
    expect(PLACES.coop).toEqual({ x: -10, y: 0, z: -21.6 });
    expect(PLACES.barnaby).toEqual({ x: -20, y: 0, z: 11.5 });
    expect(START).toEqual({ x: -10, y: 0, z: -15 });
    expect(START_FACING).toBe(0);
    expect(CHICK_SPOTS[1]).toEqual({ x: -12, y: CURB, z: 37 }); // on Elm Lane's north sidewalk
  });

  it("reads the day from the URL, and links to the next, keeping the rest of the URL", () => {
    expect(levelNumber("", 3)).toBe(1);
    expect(levelNumber("?level=2", 3)).toBe(2);
    expect(levelNumber("?level=9", 3)).toBe(1);
    expect(levelNumber("?level=x", 3)).toBe(1);
    expect(nextLevelSearch("?physics&level=2", 3)).toBe("?physics=&level=3");
    expect(nextLevelSearch("?seed=4", 2)).toBe("?seed=4&level=2");
    expect(nextLevelSearch("?level=3", 3)).toBeUndefined();
    expect(nextLevelSearch("")).toBe(LEVELS.length > 1 ? "?level=2" : undefined);
  });

  it("says what's wrong with a level", () => {
    const letter = level1.items[0]!;
    const bad: Level = {
      ...level1,
      characters: [...level1.characters, { ...level1.characters[0]! }, { id: "coop", name: "Coop", kind: "goose", at: { x: 0, z: 0 } }],
      items: [
        { ...letter, to: "nobody" },
        { ...letter, from: "somebody", after: "later" },
        { ...letter, id: "beaked", after: "letter" },
        { ...letter, id: "nowhere", from: [] },
      ],
    };
    expect(levelProblems(bad)).toEqual([
      'two characters are called "barnaby"',
      `"coop" is Mabel's home: call the character something else`,
      'two items are called "letter"',
      'letter goes to "nobody", but no character has that id',
      'letter starts with "somebody", but no character has that id',
      `letter waits after "later", which isn't an item listed before it`,
      "beaked starts in Mabel's beak, so it can't wait after another",
      "nowhere starts at one of no spots",
      "only one item can start in Mabel's beak",
    ]);
    expect(levelProblems({ ...level1, items: [] })).toEqual(["there are no items"]);
  });

  it("changes only the settings a level gives, object by object", () => {
    const base = { a: 1, b: { c: 2, d: [1, 2] }, e: "x" };
    expect(withOverrides(base, undefined)).toBe(base);
    expect(withOverrides(base, { b: { d: [5] } })).toEqual({ a: 1, b: { c: 2, d: [5] }, e: "x" });
    expect(withOverrides(base, { a: 3, e: "y" })).toEqual({ a: 3, b: { c: 2, d: [1, 2] }, e: "y" });
    expect(base.b.d).toEqual([1, 2]); // untouched
    expect(SETTINGS.flight.flaps).toBe(3); // day 1 changes nothing
  });

  it("stands any number of neighbours, each facing its own way, turning to her when she's near", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const looks = { paint: (name: string) => new StandardMaterial(name, scene) } as unknown as Looks;
    const cast = [
      { id: "barnaby", name: "Barnaby", kind: "rooster" as const, at: { x: -20, z: 11.5 } },
      { id: "rex", name: "Rex", kind: "rooster" as const, at: { x: 5, z: 5 }, facing: 90 },
      { id: "gus", name: "Gus", kind: "goose" as const, at: { x: 10, z: 10 }, facing: 0 },
    ];
    const n = createNeighbours(scene, looks, {}, cast);
    expect(Object.keys(n.models)).toEqual(["barnaby", "rex", "gus"]);
    expect(n.models.rex!.root.position.x).toBe(5);
    for (let i = 0; i < 200; i++) n.update({ x: 100, y: 0, z: 100 }, 16);
    expect(n.models.barnaby!.root.rotation.y).toBeCloseTo(Math.PI); // south, by default
    expect(n.models.rex!.root.rotation.y).toBeCloseTo(Math.PI / 2);
    for (let i = 0; i < 200; i++) n.update({ x: 5, y: 0, z: 0 }, 16); // she's just south of Rex
    expect(Math.abs(n.models.rex!.root.rotation.y)).toBeCloseTo(Math.PI);
    n.dispose();
    dispose();
  });
});
