export { initPhysics, type Rapier } from "./init";
export { enablePhysics, type FixedStepPhysics, type FixedStepPhysicsOptions } from "./enable";
export { COLLISION_GROUPS } from "./groups";
/** The plugin's densities (kg/m³): Density.AIR fills the world with air for `plugin.setFluidMedium` (drag, wind). */
export { Density } from "@rapierphysicsplugin/client";
export { createRagdoll, localPoint, type Anchor, type PartSpec, type Ragdoll, type RagdollOptions, type Triple } from "./ragdoll";
export {
  createPuck,
  footingOf,
  pushFor,
  steer,
  underfoot,
  ROLLING_DAMPING,
  STILL_VERTICAL,
  UNDERFOOT,
  type Puck,
  type PuckOptions,
  type Touch,
  type Vec3,
} from "./puck";
