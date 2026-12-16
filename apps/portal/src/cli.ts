// Builds the portal into apps/portal/dist. Drafts are shown unless PORTAL_ENV=production.
import { fileURLToPath } from "node:url";
import { assemblePortal } from "./assemble.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const outDir = fileURLToPath(new URL("../dist/", import.meta.url));
const production = process.env.PORTAL_ENV === "production";
// Where the site lives for good (canonical URLs, the sitemap): the custom domain, whichever Worker address serves it.
const site = { url: (process.env.PORTAL_SITE_URL ?? "https://games.aardvark.guru").replace(/\/$/, ""), name: "Games" };

const games = assemblePortal({
  root,
  outDir,
  includeDrafts: !production,
  repoUrl: "https://github.com/mikemainguy/games",
  site,
  extras: [
    { dir: "apps/gallery", path: "materials", title: "Material gallery" },
    { dir: "apps/models", path: "models", title: "Model viewer" },
  ],
});
const summary = games.map((g) => `${g.slug}${g.status === "draft" ? " (draft)" : ""}`).join(", ") || "no games";
console.log(`✓ Portal built${production ? " for production" : ""}: ${summary}`);
