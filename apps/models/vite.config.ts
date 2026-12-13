import { defineConfig } from "vite";

// The portal serves the model viewer at /models/ (apps/portal/src/cli.ts), like the material gallery.
export default defineConfig({
  base: "/models/",
  build: { target: "es2022", sourcemap: false, chunkSizeWarningLimit: 8000 },
});
