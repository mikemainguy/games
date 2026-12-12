import { describe, expect, it } from "vitest";
import { isPauseKey } from "@g/shell";
import { canTogglePause, completeSummary, isRunning, overlayFor } from "../src/view/screens";

describe("overlays", () => {
  it("shows start until a phone player taps, then a finished level, then pause", () => {
    expect(overlayFor({ started: false, paused: false, phase: "ready" })).toBe("start");
    expect(overlayFor({ started: false, paused: true, phase: "won" })).toBe("start");
    expect(overlayFor({ started: true, paused: true, phase: "won" })).toBe("complete");
    expect(overlayFor({ started: true, paused: true, phase: "playing" })).toBe("paused");
    expect(overlayFor({ started: true, paused: false, phase: "ready" })).toBe("none");
  });

  it("runs the sim only when nothing covers it", () => {
    expect(isRunning({ started: true, paused: false, phase: "playing" })).toBe(true);
    expect(isRunning({ started: true, paused: true, phase: "playing" })).toBe(false);
    expect(isRunning({ started: true, paused: false, phase: "won" })).toBe(false);
    expect(isRunning({ started: false, paused: false, phase: "ready" })).toBe(false);
  });

  it("lets pause toggle only during play", () => {
    expect(canTogglePause({ started: true, paused: false, phase: "ready" })).toBe(true);
    expect(canTogglePause({ started: true, paused: true, phase: "playing" })).toBe(true);
    expect(canTogglePause({ started: false, paused: false, phase: "ready" })).toBe(false);
    expect(canTogglePause({ started: true, paused: false, phase: "won" })).toBe(false);
  });

  it("pauses on Esc or P", () => {
    expect(["Escape", "p", "P"].map(isPauseKey)).toEqual([true, true, true]);
    expect(["Enter", " ", "r"].map(isPauseKey)).toEqual([false, false, false]);
  });
});

describe("completeSummary", () => {
  const base = { levelName: "Gaps", timeTicks: 1500, falls: 0, best: 1400, newBest: false, hasNext: true };

  it("reports the time, falls and best", () => {
    expect(completeSummary(base)).toEqual({ title: "Level complete!", lines: ["Gaps in 25.00 s", "No falls", "Best 23.33 s"] });
    expect(completeSummary({ ...base, falls: 1 }).lines[1]).toBe("1 fall (+3.00 s included)");
    expect(completeSummary({ ...base, falls: 2 }).lines[1]).toBe("2 falls (+6.00 s included)");
  });

  it("celebrates a new best without repeating the old one", () => {
    expect(completeSummary({ ...base, newBest: true, best: 1500 })).toEqual({ title: "New best!", lines: ["Gaps in 25.00 s", "No falls"] });
  });

  it("says when the last level is done", () => {
    expect(completeSummary({ ...base, hasNext: false }).title).toBe("All levels complete!");
    expect(completeSummary({ ...base, hasNext: false, newBest: true }).lines.at(-1)).toBe("That was the last level!");
    expect(completeSummary({ ...base, best: undefined }).lines).toHaveLength(2);
  });
});
