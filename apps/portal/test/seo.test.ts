import { describe, expect, it } from "vitest";
import { renderAbout, renderLauncher } from "../src/page.ts";
import { headTags, jsonLd, pitchOf, previewOf, renderRobots, renderSitemap, videoGame, withGameHead } from "../src/seo.ts";
import { REPO, SITE, game } from "./fixtures.ts";

/** The JSON-LD objects in a page. */
const structured = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!) as Record<string, unknown>);

describe("head tags", () => {
  it("give a description, an absolute canonical on the site's own address, social tags and the icon", () => {
    const tags = headTags({ site: SITE, title: 'A "b" & c', description: "Fun <3", path: "/games/demo/about/" });
    expect(tags).toContain('<meta name="description" content="Fun &lt;3">');
    expect(tags).toContain('<link rel="canonical" href="https://play.example/games/demo/about/">');
    expect(tags).toContain('<meta property="og:title" content="A &quot;b&quot; &amp; c">');
    expect(tags).toContain('<meta name="twitter:card" content="summary">');
    expect(tags).toContain('href="/favicon.svg"');
    expect(tags).not.toContain("og:image");
  });

  it("use the thumbnail as a large preview image when there is one", () => {
    const tags = headTags({ site: SITE, title: "t", description: "d", path: "/", image: "/games/demo/thumbnail.png" });
    expect(tags).toContain('<meta property="og:image" content="https://play.example/games/demo/thumbnail.png">');
    expect(tags).toContain('content="summary_large_image"');
  });

  it("go into a game's own page, replacing its title, and leave a page with no head alone", () => {
    const html = withGameHead('<html><head><meta charset="UTF-8" /><title>For Punch</title></head><body></body></html>', game(), SITE);
    expect(html).toContain("<title>Play Demo: a free browser game | Games</title>");
    expect(html).not.toContain("For Punch");
    expect(html).toContain('<link rel="canonical" href="https://play.example/games/demo/">');
    expect(html.indexOf("canonical")).toBeLessThan(html.indexOf("</head>"));
    expect(withGameHead("<html><head></head></html>", game(), SITE)).toContain("<title>Play Demo");
    expect(withGameHead("<html>demo</html>", game(), SITE)).toBe("<html>demo</html>");
  });
});

describe("structured data", () => {
  it("can't be closed early by a game's text", () => {
    expect(jsonLd({ name: "</script><b>" })).toBe('<script type="application/ld+json">{"name":"\\u003c/script>\\u003cb>"}</script>');
  });

  it("describes a game as a free browser VideoGame, dated only once released", () => {
    expect(videoGame(game({ hasThumbnail: true }), SITE)).toMatchObject({
      "@type": "VideoGame",
      name: "Demo",
      url: "https://play.example/games/demo/about/",
      gamePlatform: "Web browser",
      isAccessibleForFree: true,
      datePublished: "2026-12-01",
      image: "https://play.example/games/demo/thumbnail.png",
    });
    expect(videoGame(game({ released: null }), SITE)).not.toHaveProperty("datePublished");
  });
});

describe("a SPEC.md's pitch", () => {
  it("is the Pitch section's paragraphs as plain text", () => {
    const spec = "# Demo\n\n- **Slug:** `demo`\n\n## Pitch\n\nRoll a **ball** onto the `pad`,\nquickly.\n\nThen [again](x.md).\n\n## Core loop\n\n1. Roll.\n";
    expect(pitchOf(spec)).toEqual(["Roll a ball onto the pad, quickly.", "Then again."]);
  });

  it("can be the last section, or missing", () => {
    expect(pitchOf("## Pitch\n\nLast one.\n")).toEqual(["Last one."]);
    expect(pitchOf("# Demo\n\n## Core loop\n")).toEqual([]);
  });
});

describe("a game's about page", () => {
  const html = renderAbout(game(), { repoUrl: REPO, site: SITE, pitch: ["It's <fun>."] });

  it("has a title and text search can rank, and a way to play", () => {
    expect(html).toContain("<title>Demo: a free browser game | Games</title>");
    expect(html).toContain("<h1>Demo</h1>");
    expect(html).toContain("<p>It&#39;s &lt;fun&gt;.</p>");
    expect(html).toContain("<p>Arrows.</p>");
    expect(html).toContain("Plays on a computer.");
    expect(html).toContain('<a class="button" href="/games/demo/">Play Demo</a>');
    expect(html).toContain(`href="${REPO}/blob/main/games/demo/SPEC.md"`);
    expect(html).toContain('<link rel="canonical" href="https://play.example/games/demo/about/">');
  });

  it("carries the game's structured data, and has no pitch heading without a pitch", () => {
    expect(structured(html)).toEqual([videoGame(game(), SITE)]);
    expect(renderAbout(game(), { repoUrl: REPO, site: SITE })).not.toContain("About the game");
  });
});

describe("the launcher", () => {
  const html = renderLauncher([game(), game({ slug: "two", title: "Two" })], { repoUrl: REPO, site: SITE });

  it("has a descriptive title, its canonical, and links to each game's about page", () => {
    expect(html).toContain("<title>Games: small free browser games, one a week</title>");
    expect(html).toContain('<link rel="canonical" href="https://play.example/">');
    expect(html).toContain('<a href="/games/two/about/">More about Two</a>');
  });

  it("lists the games as structured data", () => {
    const [data] = structured(html);
    expect(data!["@graph"]).toContainEqual({
      "@type": "ItemList",
      itemListElement: [
        { "@type": "ListItem", position: 1, url: "https://play.example/games/demo/about/", name: "Demo" },
        { "@type": "ListItem", position: 2, url: "https://play.example/games/two/about/", name: "Two" },
      ],
    });
  });
});

describe("sitemap and robots.txt", () => {
  it("list the launcher, each live game's pages and the extras, never drafts", () => {
    const xml = renderSitemap(SITE, [game(), game({ slug: "wip", status: "draft", released: null })], ["/materials/"]);
    expect(xml).toContain("<loc>https://play.example/</loc>");
    expect(xml).toContain("<url><loc>https://play.example/games/demo/about/</loc><lastmod>2026-12-01</lastmod></url>");
    expect(xml).toContain("<loc>https://play.example/games/demo/</loc>");
    expect(xml).toContain("<loc>https://play.example/materials/</loc>");
    expect(xml).not.toContain("wip");
    expect(renderSitemap(SITE, [game({ slug: "soon", released: "2027-01-01", scheduled: true })])).not.toContain("soon");
    expect(renderRobots(SITE)).toContain("Sitemap: https://play.example/sitemap.xml");
  });
});

describe("a game's preview clip", () => {
  const entry = (name: string, ext = "mp4", type = "video/mp4") => ({ name, key: `sha256/${"a".repeat(64)}.${ext}`, type });

  it("is found in the asset manifest by name, MP4 before WebM", () => {
    const manifest = { assets: [entry("hen.glb", "glb", "model/gltf-binary"), entry("preview.webm", "webm", "video/webm"), entry("preview.mp4")] };
    expect(previewOf(manifest)).toEqual({ src: `/assets/sha256/${"a".repeat(64)}.mp4`, type: "video/mp4" });
    expect(previewOf({ assets: [entry("preview.webm", "webm", "video/webm")] })?.type).toBe("video/webm");
  });

  it("is absent when the manifest has none, or is malformed", () => {
    expect(previewOf({ assets: [] })).toBeUndefined();
    expect(previewOf({ assets: [{ name: "preview.mp4" }] })).toBeUndefined();
    expect(previewOf(null)).toBeUndefined();
    expect(previewOf({})).toBeUndefined();
  });

  it("loops silently at the top of the about page, the thumbnail showing until it plays", () => {
    const preview = { src: "/assets/sha256/x.mp4", type: "video/mp4" };
    const html = renderAbout(game({ hasThumbnail: true }), { repoUrl: REPO, site: SITE, preview });
    expect(html).toContain('<video autoplay muted loop playsinline preload="auto" poster="/games/demo/thumbnail.png"');
    expect(html).toContain('<source src="/assets/sha256/x.mp4" type="video/mp4">');
    expect(renderAbout(game(), { repoUrl: REPO, site: SITE })).not.toContain("<video");
    expect(renderAbout(game(), { repoUrl: REPO, site: SITE, preview })).not.toContain("poster=");
  });
});
