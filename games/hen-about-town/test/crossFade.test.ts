import { describe, expect, it } from "vitest";
import { fadeTowards, startFade, weightOf } from "../src/view/crossFade";

const weights = (f: ReturnType<typeof startFade<string>>) => ["idle", "flap", "glide", "walk"].map((c) => weightOf(f, c));

describe("cross-fading clips (Babylon blends rotations right only with two clips weighted, summing to 1)", () => {
  it("fades the new clip in and the old out, then drops the old to exactly 0", () => {
    const f = startFade("idle");
    expect(weights(f)).toEqual([1, 0, 0, 0]);
    fadeTowards(f, "flap", 0.5);
    expect(weights(f)).toEqual([0.5, 0.5, 0, 0]);
    for (let i = 0; i < 20; i++) fadeTowards(f, "flap", 0.5);
    expect(weights(f)).toEqual([0, 1, 0, 0]);
    expect(f.previous).toBeUndefined();
  });

  it("never weights a third clip: switching mid-fade keeps whichever showed more", () => {
    const f = startFade("idle");
    fadeTowards(f, "flap", 0.7); // flap 0.7, idle 0.3
    fadeTowards(f, "glide", 0.5);
    expect(weights(f)).toEqual([0, 0.5, 0.5, 0]);
    fadeTowards(f, "walk", 0.2); // glide only at 0.5: it's the one kept, from full
    expect(weights(f).filter((w) => w > 0)).toHaveLength(2);
    for (let i = 0; i < 5; i++) {
      fadeTowards(f, i % 2 ? "idle" : "flap", 0.3);
      const w = weights(f);
      expect(w.filter((x) => x > 0).length).toBeLessThanOrEqual(2);
      expect(w.reduce((a, b) => a + b)).toBeCloseTo(1, 10);
    }
  });

  it("turning back to the clip fading out picks up where it was", () => {
    const f = startFade("idle");
    fadeTowards(f, "flap", 0.25); // flap 0.25, idle 0.75
    fadeTowards(f, "idle", 0); // straight back
    expect(weights(f)).toEqual([0.75, 0.25, 0, 0]);
  });
});
