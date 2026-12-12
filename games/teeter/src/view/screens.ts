import type { Phase } from "../sim/world";
import { formatHeight } from "./hud";

/** Which overlay covers the game. "none" means it is running. */
export type Overlay = "paused" | "over" | "none";

export interface Session {
  paused: boolean;
  phase: Phase;
}

/** A finished run shows its card (the blocks keep tumbling behind it); otherwise pause, or nothing. */
export function overlayFor({ paused, phase }: Session): Overlay {
  if (phase === "lost") return "over";
  return paused ? "paused" : "none";
}

/** The sim steps unless paused, so a lost tower keeps falling behind the card. */
export const isRunning = (session: Session) => !session.paused;

/** Pause can be toggled only during play, not once the run is over. */
export const canTogglePause = (session: Session) => session.phase === "playing";

/** Esc or P toggles pause on a keyboard. */
export const isPauseKey = (key: string) => key === "Escape" || key.toLowerCase() === "p";

export interface RunResult {
  /** The run's best height, in centimetres. */
  height: number;
  placed: number;
  /** The best before this run. */
  best: number | undefined;
  newBest: boolean;
}

/** The game-over card: a title and its lines. */
export function overSummary({ height, placed, best, newBest }: RunResult): { title: string; lines: string[] } {
  const lines = [`Tower ${formatHeight(height)}`, `${placed} ${placed === 1 ? "block" : "blocks"} placed`];
  if (newBest) lines.push(best === undefined ? "Your first record!" : `Old best ${formatHeight(best)}`);
  else if (best !== undefined) lines.push(`Best ${formatHeight(best)}`);
  return { title: newBest ? "New best!" : "It toppled!", lines };
}
