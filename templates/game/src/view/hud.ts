import type { Phase } from "../sim/world";

/** The status line for each phase. */
export function statusText(phase: Phase): string {
  switch (phase) {
    case "playing":
      return "Roll onto the green pad (arrows / WASD)";
    case "won":
      return "You made it! Press R to play again";
    case "lost":
      return "You fell off. Press R to try again";
  }
}
