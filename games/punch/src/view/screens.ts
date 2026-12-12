import type { Card } from "@g/shell";
import type { Phase } from "../sim/world";

/** Which overlay covers the game. "none" means it's in play (or the ending is still unfolding). */
export type Overlay = "title" | "paused" | "memorial" | "none";

export interface Session {
  /** False until the title card's Begin. */
  started: boolean;
  paused: boolean;
  phase: Phase;
  /** Milliseconds since the player let Punch's lantern go. */
  releasedMs: number;
  /** The album's slideshow is open: the day holds still under it, with no pause card. */
  viewing?: boolean;
}

/** The lanterns rise for this long before the memorial card appears. */
export const CARD_DELAY_MS = 9000;

export function overlayFor({ started, paused, phase, releasedMs, viewing = false }: Session): Overlay {
  if (!started) return "title";
  if (viewing && phase !== "released") return "none";
  if (phase === "released") return releasedMs >= CARD_DELAY_MS ? "memorial" : "none";
  return paused ? "paused" : "none";
}

/** The sim keeps stepping through the ending, so the troop gathers round Punch under the lanterns. */
export const isRunning = ({ started, paused, viewing = false }: Session) => started && !paused && !viewing;

/** Pause only during the journey itself. */
export const canTogglePause = ({ started, phase }: Session) => started && (phase === "ready" || phase === "playing");

/** The last card: no statistics, just thanks (dec-2wc4h9x). index.html adds the dedication line. */
export const memorialCard = (): Card => ({
  title: "For Punch",
  lines: ["Thank you for showing us how to hold on, and how to reach out."],
});
