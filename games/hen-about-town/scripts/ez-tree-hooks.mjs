// Node module hooks so scripts/trees.mjs can run EZ-Tree's source as it is (it's written for Vite): imports without
// an extension get ".js", its JSON presets load as modules, and its texture imports become the files' paths.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

export async function resolve(specifier, context, next) {
  if (specifier.startsWith(".") && !/\.[a-z]+$/.test(specifier)) return next(`${specifier}.js`, context);
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (/\.(jpg|png)$/.test(url)) return { format: "module", source: `export default ${JSON.stringify(fileURLToPath(url))};`, shortCircuit: true };
  if (url.endsWith(".json") && url.includes("ez-tree")) {
    return { format: "module", source: `export default ${await readFile(fileURLToPath(url), "utf8")};`, shortCircuit: true };
  }
  return next(url, context);
}
