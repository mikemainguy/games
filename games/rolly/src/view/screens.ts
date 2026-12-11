import { FALL_PENALTY_TICKS } from "../sim/rules";
import type { Phase } from "../sim/world";
import { formatTime } from "./hud";

/** Which overlay covers the game (iss-c3v3dft). "none" means the game is running. */
export type Overlay = "start" | "paused" | "complete" | "none";

export interface Session {
  /** False on a phone until "Tap to start"; always true on a desktop. */
  started: boolean;
  paused: boolean;
  phase: Phase;
}

/** The start screen first, then a finished level, then pause; otherwise nothing covers the game. */
export function overlayFor({ started, paused, phase }: Session): Overlay {
  if (!started) return "start";
  if (phase === "won") return "complete";
  return paused ? "paused" : "none";
}

/** The sim only steps while nothing covers it, so pausing stops the ball and the clock. */
export const isRunning = (session: Session) => overlayFor(session) === "none";

/** Pause can be toggled only during play: not on the start screen or a finished level. */
export const canTogglePause = (session: Session) => session.started && session.phase !== "won";

/** Esc or P toggles pause on a keyboard. */
export const isPauseKey = (key: string) => key === "Escape" || key.toLowerCase() === "p";

export interface Finish {
  levelName: string;
  timeTicks: number;
  falls: number;
  best: number | undefined;
  newBest: boolean;
  /** Is there a next level to go on to? */
  hasNext: boolean;
}

/** The level-complete card: a title and its lines. */
export function completeSummary({ levelName, timeTicks, falls, best, newBest, hasNext }: Finish): { title: string; lines: string[] } {
  const title = newBest ? "New best!" : hasNext ? "Level complete!" : "All levels complete!";
  const fallLine =
    falls === 0 ? "No falls" : `${falls} ${falls === 1 ? "fall" : "falls"} (+${formatTime(falls * FALL_PENALTY_TICKS)} s included)`;
  const lines = [`${levelName} in ${formatTime(timeTicks)} s`, fallLine];
  if (!newBest && best !== undefined) lines.push(`Best ${formatTime(best)} s`);
  if (newBest && !hasNext) lines.push("That was the last level!");
  return { title, lines };
}
