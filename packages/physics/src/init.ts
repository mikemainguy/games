import { ComputeBackend, loadRapier } from "@rapierphysicsplugin/shared";

/** The Rapier module, as loaded by rapierphysicsplugin. Pass it to enablePhysics. */
export type Rapier = Awaited<ReturnType<typeof loadRapier>>;

let ready: Promise<Rapier> | undefined;

/**
 * Loads Rapier through the plugin, once; later calls return the same module.
 * Uses the plugin's compat build: inlined WASM that runs the same in browsers
 * and Node, with no bundler setup and no optional SIMD package.
 */
export function initPhysics(): Promise<Rapier> {
  ready ??= loadRapier({ backend: ComputeBackend.WASM_COMPAT });
  return ready;
}
