import { describe, expect, it } from "vitest";
import { clamp01, follow, lerp, lerpRgb, smoothstep, turnToward, walkBob, wrapAngle, yawOf } from "../src/view/pose";
import { CARD_DELAY_MS, LOST_DELAY_MS, type Session, canTogglePause, isRunning, lostCard, overlayFor, wonCard } from "../src/view/screens";

const session = (s: Partial<Session>): Session => ({ started: true, paused: false, phase: "playing", endingMs: 0, ...s });

describe("screens", () => {
  it("shows the title first, then pause, and the cards only once the evening has had a moment", () => {
    expect(overlayFor(session({ started: false }))).toBe("title");
    expect(overlayFor(session({}))).toBe("none");
    expect(overlayFor(session({ paused: true }))).toBe("paused");
    expect(overlayFor(session({ phase: "won", endingMs: CARD_DELAY_MS - 1 }))).toBe("none");
    expect(overlayFor(session({ phase: "won", endingMs: CARD_DELAY_MS }))).toBe("won");
    expect(overlayFor(session({ phase: "lost", endingMs: LOST_DELAY_MS - 1 }))).toBe("none");
    expect(overlayFor(session({ phase: "lost", endingMs: LOST_DELAY_MS }))).toBe("lost");
  });

  it("keeps the sim running through the ending, but not at sunset, before the start or while paused", () => {
    expect(isRunning(session({ phase: "won" }))).toBe(true);
    expect(isRunning(session({ phase: "lost" }))).toBe(false);
    expect(isRunning(session({ started: false }))).toBe(false);
    expect(isRunning(session({ paused: true }))).toBe(false);
  });

  it("pauses only during the day", () => {
    expect(canTogglePause(session({ phase: "ready" }))).toBe(true);
    expect(canTogglePause(session({}))).toBe(true);
    expect(canTogglePause(session({ phase: "won" }))).toBe(false);
    expect(canTogglePause(session({ started: false }))).toBe(false);
  });

  it("writes the cards", () => {
    expect(wonCard({ played: 3600, best: 3600, newBest: true })).toEqual({
      title: "Punch is never alone",
      lines: ["The whole troop are his friends now.", "Your day took 1:00.", "Your quickest day yet."],
    });
    expect(wonCard({ played: 4000, best: 3600, newBest: false }).lines.at(-1)).toBe("Your quickest day: 1:00.");
    expect(wonCard({ played: 4000, best: undefined, newBest: false }).lines).toHaveLength(2);
    expect(lostCard({ friends: 3, troopSize: 6 }).lines[0]).toBe("Punch made 3 of 6 friends today.");
    expect(lostCard({ friends: 0, troopSize: 6 }).lines[0]).toMatch(/plush/);
  });
});

describe("pose maths", () => {
  it("wraps and turns the short way round", () => {
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(Math.PI, 9);
    expect(wrapAngle(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2, 9);
    expect(turnToward(0, 0.1, 0.5)).toBe(0.1);
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1, 9); // across ±π, not the long way
    expect(turnToward(0, -1, 0.25)).toBe(-0.25);
  });

  it("faces along a direction, bobs above the ground, and eases", () => {
    expect(yawOf(0, 1)).toBe(0);
    expect(yawOf(1, 0)).toBeCloseTo(Math.PI / 2, 9);
    expect(walkBob(Math.PI * 1.5, 0.1)).toBeCloseTo(0.1, 9);
    expect(clamp01(2)).toBe(1);
    expect(smoothstep(0, 10, 5)).toBe(0.5);
    expect(smoothstep(0, 10, -1)).toBe(0);
    expect(lerp(2, 4, 0.25)).toBe(2.5);
    expect(lerpRgb([0, 0, 0], [1, 2, 3], 0.5)).toEqual([0.5, 1, 1.5]);
    expect(follow(0, 100)).toBe(0);
    expect(follow(1e6, 100)).toBeCloseTo(1, 9);
  });
});
