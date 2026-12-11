import { defineGameViteConfig } from "@g/config/vite";
import game from "./game.json" with { type: "json" };

// The portal serves this game at /games/<slug>/ (dec-qakw8pj).
export default defineGameViteConfig(game);
