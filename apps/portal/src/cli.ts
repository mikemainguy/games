// Builds the portal into apps/portal/dist. Drafts are shown unless PORTAL_ENV=production. Production also leaves out
// games whose release date (Eastern) is still to come; PORTAL_TODAY (YYYY-MM-DD) sets the day, which CI passes so
// Turbo's cache can't serve yesterday's build to the daily release run.
import { fileURLToPath } from "node:url";
import { assemblePortal } from "./assemble.ts";
import { releaseDay } from "./catalog.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const outDir = fileURLToPath(new URL("../dist/", import.meta.url));
const production = process.env.PORTAL_ENV === "production";
const today = process.env.PORTAL_TODAY || releaseDay();
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error(`PORTAL_TODAY must be YYYY-MM-DD, not "${today}"`);
// Where the site lives for good (canonical URLs, the sitemap): the custom domain, whichever Worker address serves it.
const site = { url: (process.env.PORTAL_SITE_URL ?? "https://games.aardvark.guru").replace(/\/$/, ""), name: "Games" };

const games = assemblePortal({
  root,
  outDir,
  includeDrafts: !production,
  today,
  repoUrl: "https://github.com/mikemainguy/games",
  site,
  extras: [
    { dir: "apps/gallery", path: "materials", title: "Material gallery" },
    { dir: "apps/models", path: "models", title: "Model viewer" },
  ],
});
const summary = games.map((g) => `${g.slug}${g.status === "draft" ? " (draft)" : g.scheduled ? ` (scheduled: ${g.released})` : ""}`).join(", ") || "no games";
console.log(`✓ Portal built${production ? " for production" : ""} for ${today}: ${summary}`);
