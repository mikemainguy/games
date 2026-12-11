import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { vi } from "vitest";
import type { CallTool } from "@tools/vrek-snapshot/client";

export const REAL_ROOT = fileURLToPath(new URL("../../../", import.meta.url));

/** A throwaway repo holding a copy of the real template and spec template, plus a minimal portal package.json. */
export function fixtureRepo(): string {
  const root = mkdtempSync(join(tmpdir(), "new-game-"));
  const template = join(REAL_ROOT, "templates/game");
  cpSync(template, join(root, "templates/game"), {
    recursive: true,
    filter: (src) => !relative(template, src).split(sep).includes("node_modules"),
  });
  // Build leftovers the tool must not copy, even if the real template has none right now.
  mkdirSync(join(root, "templates/game/dist"), { recursive: true });
  writeFileSync(join(root, "templates/game/dist/index.html"), "built");
  mkdirSync(join(root, "templates/game/node_modules/x"), { recursive: true });
  cpSync(join(REAL_ROOT, "specs/_TEMPLATE.md"), join(root, "specs/_TEMPLATE.md"));
  mkdirSync(join(root, "apps/portal"), { recursive: true });
  writeFileSync(
    join(root, "apps/portal/package.json"),
    `${JSON.stringify({ name: "@app/portal", devDependencies: { "@game/template": "workspace:*", wrangler: "1.0.0" } }, null, 2)}\n`,
  );
  return root;
}

/** A fake Vrek that records calls and hands out a fixed issue id. */
export function fakeVrek(id = "iss-new0001", fail?: string) {
  const call = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (name === fail) throw new Error(`Vrek ${name} failed: boom (${Object.keys(args).length} args)`);
    return name === "vrek_add_issue" ? { id } : { items: [] };
  });
  return call as unknown as CallTool & typeof call;
}
