import type { Card } from "@g/shell";
import type { Phase } from "../sim/world";
import { formatClock } from "./hud";

/** Which overlay covers the game. "none" means it's in play (or the ending is still unfolding). */
export type Overlay = "title" | "paused" | "won" | "lost" | "none";

export interface Session {
  /** False until the title card's Begin. */
  started: boolean;
  paused: boolean;
  phase: Phase;
  /** Milliseconds since the day ended. */
  endingMs: number;
}

/** The lanterns rise for this long before the memorial card appears. */
export const CARD_DELAY_MS = 7000;
/** After sunset, the sky darkens a little before the card. */
export const LOST_DELAY_MS = 1800;

export function overlayFor({ started, paused, phase, endingMs }: Session): Overlay {
  if (!started) return "title";
  if (phase === "won") return endingMs >= CARD_DELAY_MS ? "won" : "none";
  if (phase === "lost") return endingMs >= LOST_DELAY_MS ? "lost" : "none";
  return paused ? "paused" : "none";
}

/** The sim keeps stepping after a win, so the troop gathers round Punch under the lanterns; it stops at sunset. */
export const isRunning = ({ started, paused, phase }: Session) => started && !paused && phase !== "lost";

/** Pause only during the day itself. */
export const canTogglePause = ({ started, phase }: Session) => started && (phase === "ready" || phase === "playing");

export function wonCard({ played, best, newBest }: { played: number; best: number | undefined; newBest: boolean }): Card {
  const lines = ["The whole troop are his friends now.", `Your day took ${formatClock(played)}.`];
  if (newBest) lines.push("Your quickest day yet.");
  else if (best !== undefined) lines.push(`Your quickest day: ${formatClock(best)}.`);
  return { title: "Punch is never alone", lines };
}

export function lostCard({ friends, troopSize }: { friends: number; troopSize: number }): Card {
  const made =
    friends === 0 ? "Punch hugged his plush and watched the troop settle down for the night." : `Punch made ${friends} of ${troopSize} friends today.`;
  return { title: "The sun has set", lines: [made, "Tomorrow is another day."] };
}
