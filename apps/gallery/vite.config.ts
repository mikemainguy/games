import { defineConfig } from "vite";

// The portal serves the gallery at /materials/ (apps/portal/src/cli.ts).
// No source maps: with PBR and every material shader the map would pass
// Cloudflare's 25 MiB per-file limit (iss-jc4h4bd), and nobody debugs the gallery in production.
export default defineConfig({
  base: "/materials/",
  build: { target: "es2022", sourcemap: false, chunkSizeWarningLimit: 8000 },
});
