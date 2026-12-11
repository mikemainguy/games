import type { UserConfig } from "vite";

export declare const SLUG_PATTERN: RegExp;
export declare function defineGameViteConfig(game: { slug: string }, overrides?: UserConfig): UserConfig;
