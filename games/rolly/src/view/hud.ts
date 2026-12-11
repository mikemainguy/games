import type { Phase } from "../sim/world";

/** Ticks (60 per second) as "12.34" or "1:02.35". */
export function formatTime(ticks: number): string {
  const hundredths = Math.round((ticks / 60) * 100);
  const minutes = Math.floor(hundredths / 6000);
  const seconds = ((hundredths % 6000) / 100).toFixed(2);
  return minutes > 0 ? `${minutes}:${seconds.padStart(5, "0")}` : seconds;
}

export interface HudState {
  /** The level being played, from 0. */
  level: number;
  levelName: string;
  levelCount: number;
  phase: Phase;
  coinsLeft: number;
  coinCount: number;
  timeTicks: number;
  best: number | undefined;
  /** This run set a new best. */
  newBest: boolean;
}

/** The two HUD lines: the status, then the level, coins, time and best. */
export function hudText(s: HudState): [string, string] {
  const bestText = s.best === undefined ? "best –" : `best ${formatTime(s.best)}`;
  const stats = `Level ${s.level + 1}/${s.levelCount} ${s.levelName} · coins ${s.coinCount - s.coinsLeft}/${s.coinCount} · ${formatTime(s.timeTicks)} · ${bestText}`;
  switch (s.phase) {
    case "ready":
      return [`Level ${s.level + 1}: ${s.levelName}. Collect every coin! Arrows/WASD to roll, Space to jump`, stats];
    case "playing":
      return ["", stats];
    case "won": {
      const result = `${s.newBest ? "New best! " : ""}All coins in ${formatTime(s.timeTicks)}.`;
      const next = s.level + 1 < s.levelCount ? "Enter for the next level, R to retry" : `That's every level! R to retry, 1–${s.levelCount} to pick a level`;
      return [`${result} ${next}`, stats];
    }
  }
}
