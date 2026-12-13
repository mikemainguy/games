import type { Layout, MemoryId } from "./layout";
import { MEMORY_HEIGHT, MEMORY_RADIUS, type Vec3, horizontalDistance } from "./rules";

/** The memory spots Punch's feet have just found: not found before, open now (a later rung of his story waits), and within reach. */
export function foundMemories(layout: Layout, feet: Vec3, remembered: ReadonlySet<MemoryId>, open: (id: MemoryId) => boolean): MemoryId[] {
  return layout.memories
    .filter((m) => !remembered.has(m.id) && Math.abs(feet.y - m.y) <= MEMORY_HEIGHT && open(m.id) && horizontalDistance(feet, m) <= MEMORY_RADIUS)
    .map((m) => m.id);
}
