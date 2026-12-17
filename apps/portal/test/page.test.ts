import { describe, expect, it } from "vitest";
import { escapeHtml, madeLinks, renderLauncher } from "../src/page.ts";
import { REPO, SITE, game } from "./fixtures.ts";

describe("renderLauncher", () => {
  const html = renderLauncher([game(), game({ slug: "wip", title: "WIP", status: "draft", released: null, hasThumbnail: true })], {
    repoUrl: REPO, site: SITE,
  });

  it("links each card to its game at /games/<slug>/", () => {
    expect(html).toContain('<a class="play" href="/games/demo/">');
    expect(html).toContain('href="/games/wip/"');
  });

  it("uses a generated title card, or the game's thumbnail if it has one", () => {
    expect(html).toContain('<span class="title-card" aria-hidden="true">Demo</span>');
    expect(html).toContain('<img src="/games/wip/thumbnail.png"');
  });

  it("marks drafts, lists platforms and shows release dates", () => {
    expect(html).toContain('<span class="badge draft">draft</span>');
    expect(html).toContain('<span class="badge">desktop</span>');
    expect(html).toContain('<time datetime="2026-12-01">');
    expect(html.match(/<time/g)).toHaveLength(1);
  });

  it("marks a game that's live but not yet released as scheduled", () => {
    const soon = renderLauncher([game({ slug: "soon", released: "2027-01-01", scheduled: true })], { repoUrl: REPO, site: SITE });
    expect(soon).toContain('<span class="badge draft scheduled">scheduled</span>');
    expect(soon).toContain('<time datetime="2027-01-01">');
  });

  it("links how each game was made, and the repo's plans in the footer", () => {
    expect(html).toContain(`href="${REPO}/blob/main/games/demo/SPEC.md"`);
    expect(html).toContain(`href="${REPO}/tree/main/games/demo"`);
    expect(html).toContain("History (iss-abc1234)");
    expect(html).toContain(`href="${REPO}/tree/main/docs/vrek"`);
  });

  it("escapes text from game.json", () => {
    const evil = renderLauncher([game({ title: '<script>alert("x")</script>', description: "Tom & Jerry's" })], { repoUrl: REPO, site: SITE });
    expect(evil).not.toContain("<script>");
    expect(evil).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(evil).toContain("Tom &amp; Jerry&#39;s");
  });

  it("says so when there are no games", () => {
    expect(renderLauncher([], { repoUrl: REPO, site: SITE })).toContain("No games yet");
  });
});

describe("madeLinks", () => {
  it("searches the repo's commits for the game's Vrek issue", () => {
    const history = madeLinks(game(), REPO)[2]!;
    expect(history.href).toBe("https://github.com/search?q=repo%3Aacme%2Fgames%20iss-abc1234&type=commits");
  });

  it("escapes all HTML special characters", () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  });
});
