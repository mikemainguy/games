import { describe, expect, it } from "vitest";
import { ANGRY_FADE, CLUCK_GAP, type CluckAudio, createClucks } from "../src/audio/clucks";

function recorder(phrases = 5) {
  const heard: string[] = [];
  const out: CluckAudio = { phrases, phrase: (i) => heard.push(`phrase ${i}`), angry: (on) => heard.push(on ? "angry" : "calm") };
  return { heard, out };
}
/** Runs `seconds` of frames; returns when (s) each sound started. */
function run(clucks: ReturnType<typeof createClucks>, heard: string[], seconds: number, rolling: (t: number) => boolean = () => false, dt = 1 / 60) {
  const at: { t: number; what: string }[] = [];
  for (let t = 0; t < seconds; t += dt) {
    const before = heard.length;
    clucks.update(rolling(t), dt);
    for (const what of heard.slice(before)) at.push({ t, what });
  }
  return at;
}

describe("her clucking", () => {
  it("clucks a random phrase every 2–5 s while she walks about", () => {
    const { heard, out } = recorder();
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const at = run(createClucks(out, random), heard, 120);
    const gaps = at.slice(1).map((c, i) => c.t - at[i]!.t);
    expect(at.length).toBeGreaterThan(120 / CLUCK_GAP[1]);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(CLUCK_GAP[0] - 0.02);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(CLUCK_GAP[1] + 0.02);
    expect(new Set(at.map((c) => c.what)).size).toBeGreaterThan(2); // not one phrase over and over
    expect(at.every((c) => /^phrase [0-4]$/.test(c.what))).toBe(true);
  });

  it("squawks while she rolls, then fades and clucks calmly again", () => {
    const { heard, out } = recorder();
    const rolling = (t: number) => t >= 1 && t < 6;
    const at = run(createClucks(out, () => 0), heard, 12, rolling);
    expect(at.filter((c) => c.what === "angry").map((c) => Math.round(c.t))).toEqual([1]);
    expect(at.filter((c) => c.what === "calm").map((c) => Math.round(c.t))).toEqual([6]);
    const during = at.filter((c) => c.t > 1.1 && c.t < 6 + ANGRY_FADE + CLUCK_GAP[0] - 0.05);
    expect(during.map((c) => c.what)).toEqual(["calm"]); // no calm clucks while rolling, nor while the squawk fades
    expect(at.some((c) => c.what.startsWith("phrase") && c.t > 6 + ANGRY_FADE)).toBe(true);
  });

  it("is quiet while paused, and without phrases", () => {
    const { heard, out } = recorder(0);
    const clucks = createClucks(out);
    for (let i = 0; i < 1000; i++) clucks.update(false, 0.1);
    expect(heard).toEqual([]);
    const other = recorder();
    const paused = createClucks(other.out);
    for (let i = 0; i < 1000; i++) paused.update(false, 0);
    expect(other.heard).toEqual([]);
  });
});
