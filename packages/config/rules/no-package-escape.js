import { existsSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";

/** @type {Map<string, string | null>} */
const rootCache = new Map();

/**
 * Nearest directory at or above `dir` that holds a package.json, or null.
 *
 * @param {string} dir
 * @returns {string | null}
 */
export function findPackageRoot(dir) {
  const cached = rootCache.get(dir);
  if (cached !== undefined) return cached;
  let current = dir;
  let root = null;
  for (;;) {
    if (existsSync(join(current, "package.json"))) {
      root = current;
      break;
    }
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  rootCache.set(dir, root);
  return root;
}

/**
 * Rejects relative imports that resolve outside the importing file's package,
 * e.g. `../../other-game/src/x`. Packages share code only through workspace
 * package names, so games cannot reach into each other (dec-2749wtf).
 *
 * @type {import("eslint").Rule.RuleModule}
 */
export const noPackageEscape = {
  meta: {
    type: "problem",
    docs: { description: "Disallow relative imports that leave the current package" },
    schema: [],
    messages: {
      escape:
        "'{{source}}' reaches outside this package. Import shared code by package name from packages/ instead (dec-2749wtf).",
    },
  },
  create(context) {
    const fileDir = dirname(context.filename);
    const root = findPackageRoot(fileDir);

    /** @param {import("estree").Node | null | undefined} node */
    function check(node) {
      if (!root || node?.type !== "Literal" || typeof node.value !== "string") return;
      const source = node.value;
      if (!source.startsWith(".")) return;
      const target = resolve(fileDir, source);
      if (target === root || target.startsWith(root + sep)) return;
      context.report({ node, messageId: "escape", data: { source } });
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
    };
  },
};
