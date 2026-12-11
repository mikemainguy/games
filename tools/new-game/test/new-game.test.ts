import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NewGameError, newGame } from "../src/new-game.ts";
import { fakeVrek, fixtureRepo } from "./fixtures.ts";

const TODAY = "2026-12-11";
const portalDeps = (root: string) =>
  Object.keys((JSON.parse(readFileSync(join(root, "apps/portal/package.json"), "utf8")) as { devDependencies: object }).devDependencies);

describe("newGame", () => {
  it("scaffolds the game, opens its Vrek issue and adds it to the portal", async () => {
    const root = fixtureRepo();
    const vrek = fakeVrek("iss-made001");
    const result = await newGame({ root, slug: "push-ball", today: TODAY, vrek });
    expect(result).toEqual({ slug: "push-ball", title: "Push Ball", dir: "games/push-ball", issue: "iss-made001", createdIssue: true });
    const [, args] = vrek.mock.calls.find(([name]) => name === "vrek_add_issue")!;
    expect(args).toMatchObject({
      title: "Build Push Ball (games/push-ball)",
      tags: ["game:push-ball"],
      serves: ["gol-9dr3g3a", "gol-ya2ggcm"],
      touches: ["games/push-ball"],
    });
    expect(String(args.body)).toContain("written 2026-12-11");
    expect(JSON.parse(readFileSync(join(root, "games/push-ball/game.json"), "utf8")).vrekIssue).toBe("iss-made001");
    expect(readFileSync(join(root, "games/push-ball/SPEC.md"), "utf8")).toMatch(/^# Push Ball$/m);
    expect(portalDeps(root)).toContain("@game/push-ball");
  });

  it("links an existing issue without needing Vrek, and uses the given title", async () => {
    const root = fixtureRepo();
    const result = await newGame({ root, slug: "demo", title: "  My Demo ", issue: "iss-xm5qcny", today: TODAY });
    expect(result).toMatchObject({ title: "My Demo", issue: "iss-xm5qcny", createdIssue: false });
  });

  it.each([
    [{ slug: "Bad Slug" }, /not a valid slug/],
    [{ slug: "demo", issue: "123" }, /not a Vrek issue id/],
    [{ slug: "demo" }, /Vrek is needed/],
  ])("rejects %j before writing anything", async (options, message) => {
    const root = fixtureRepo();
    await expect(newGame({ root, today: TODAY, ...options })).rejects.toThrow(message);
    expect(existsSync(join(root, "games"))).toBe(false);
  });

  it("refuses a slug that already exists", async () => {
    const root = fixtureRepo();
    await newGame({ root, slug: "demo", issue: "iss-xm5qcny", today: TODAY });
    await expect(newGame({ root, slug: "demo", issue: "iss-xm5qcny", today: TODAY })).rejects.toThrow(NewGameError);
  });

  it("writes nothing when Vrek is down", async () => {
    const root = fixtureRepo();
    await expect(newGame({ root, slug: "demo", today: TODAY, vrek: fakeVrek(undefined, "vrek_list") })).rejects.toThrow(/boom/);
    expect(existsSync(join(root, "games/demo"))).toBe(false);
  });

  it("removes the copy if opening the issue fails", async () => {
    const root = fixtureRepo();
    await expect(newGame({ root, slug: "demo", today: TODAY, vrek: fakeVrek(undefined, "vrek_add_issue") })).rejects.toThrow(/boom/);
    expect(existsSync(join(root, "games/demo"))).toBe(false);
    expect(portalDeps(root)).not.toContain("@game/demo");
  });
});
