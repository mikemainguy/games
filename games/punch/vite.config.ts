import { fileURLToPath } from "node:url";
import { defineGameViteConfig } from "@g/config/vite";
import game from "./game.json" with { type: "json" };

// The portal serves this game at /games/<slug>/ (dec-qakw8pj).
// Two pages: the game, and "Remember Punch" (remember/), where players can share their own thoughts.
export default defineGameViteConfig(game, {
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("index.html", import.meta.url)),
        remember: fileURLToPath(new URL("remember/index.html", import.meta.url)),
      },
    },
  },
});
