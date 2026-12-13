import type { Plugin, UserConfig } from "vite";

export declare const SLUG_PATTERN: RegExp;
export declare function defineGameViteConfig(game: { slug: string }, overrides?: UserConfig): UserConfig;
export declare function localAsset(root: string, key: string): { file: string; type: string } | undefined;
export declare function serveAssets(): Plugin;
