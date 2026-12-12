import { keyEvent } from "@g/testing";
import { describe, expect, it, vi } from "vitest";
import {
  MOVE_KEYS,
  createBest,
  createHeldKeys,
  createOverlays,
  createSafeStore,
  fillCard,
  isPauseKey,
  numberParam,
  pauseWhenHidden,
  screenToWorld,
  seedParam,
  sumAxes,
} from "../src";

describe("screenToWorld", () => {
  it("makes screen up push away from the camera, and passes other fields through", () => {
    // Camera on -z looking at +z (alpha = -π/2): up is +z, right is +x.
    expect(screenToWorld({ x: 1, z: 1, jump: true }, -Math.PI / 2)).toEqual({ x: 1, z: 1, jump: true });
    // Camera on +x (alpha = 0): up is -x, right is +z.
    expect(screenToWorld({ x: 1, z: 1 }, 0)).toEqual({ x: -1, z: 1 });
  });
});

describe("held keys", () => {
  it("tracks game keys case-blind, blocks the browser's action for chosen keys, and releases on blur", () => {
    const target = new EventTarget();
    const keys = createHeldKeys(target, { keys: [...Object.keys(MOVE_KEYS), " "], preventDefault: [" "] });
    const space = keyEvent("keydown", " ");
    const up = keyEvent("keydown", "W");
    const shift = keyEvent("keydown", "Shift");
    for (const e of [space, up, shift]) target.dispatchEvent(e);
    expect([...keys.held]).toEqual([" ", "w"]);
    expect([space.defaultPrevented, up.defaultPrevented, shift.defaultPrevented]).toEqual([true, false, false]);
    target.dispatchEvent(keyEvent("keyup", " "));
    expect([...keys.held]).toEqual(["w"]);
    target.dispatchEvent(new Event("blur"));
    expect(keys.held.size).toBe(0);
    keys.dispose();
    target.dispatchEvent(keyEvent("keydown", "a"));
    expect(keys.held.size).toBe(0);
  });

  it("blocks every game key by default", () => {
    const target = new EventTarget();
    createHeldKeys(target, { keys: ["ArrowUp"] });
    const e = keyEvent("keydown", "ArrowUp");
    target.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  it("sums axes so opposite keys cancel, ignoring keys without one", () => {
    expect(sumAxes(["ArrowRight", "w", "a", " "], MOVE_KEYS, ["x", "z"])).toEqual({ x: 0, z: 1 });
  });

  it("knows the pause keys", () => {
    expect(["Escape", "p", "P", "q"].map(isPauseKey)).toEqual([true, true, true, false]);
  });
});

describe("saved bests", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  it("reads positive integers under the game's prefix, ignoring junk", () => {
    const m = memory();
    m.data.set("g:a", "12").set("g:b", "-3").set("g:c", "1.5").set("g:d", "x");
    const store = createSafeStore(m, "g");
    expect(["a", "b", "c", "d", "e"].map(store.readCount)).toEqual([12, undefined, undefined, undefined, undefined]);
    store.write("a", 7);
    expect(m.data.get("g:a")).toBe("7");
  });

  it("keeps working in memory when storage is missing or throws", () => {
    const broken = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("full"); } };
    for (const s of [undefined, broken]) {
      const best = createBest(createSafeStore(s, "g"), "best", "higher");
      expect(best.value).toBeUndefined();
      expect(best.offer(5)).toBe(true);
      expect(best.value).toBe(5);
    }
  });

  it("keeps the highest or the lowest, ignoring non-positive results", () => {
    const m = memory();
    const high = createBest(createSafeStore(m, "t"), "best-cm", "higher");
    expect([high.offer(0), high.offer(120), high.offer(120), high.offer(90), high.offer(150)]).toEqual([false, true, false, false, true]);
    expect(m.data.get("t:best-cm")).toBe("150");
    expect(createBest(createSafeStore(m, "t"), "best-cm", "higher").value).toBe(150);
    const low = createBest(createSafeStore(m, "r"), "best-ticks:0", "lower");
    expect([low.offer(600), low.offer(600), low.offer(700), low.offer(500), low.offer(2.5)]).toEqual([true, false, false, true, false]);
  });
});

describe("URL switches", () => {
  it("reads numbers, clamping them and ignoring blanks and junk", () => {
    expect(numberParam("?corner=0.7", "corner")).toBe(0.7);
    expect(numberParam("?corner=9", "corner", { min: 0, max: 1 })).toBe(1);
    expect(numberParam("?corner=-9", "corner", { min: 0, max: 1 })).toBe(0);
    expect(["", "?corner=", "?corner=%20", "?corner=abc", "?other=1"].map((s) => numberParam(s, "corner"))).toEqual(
      Array(5).fill(undefined),
    );
    expect(numberParam("?n=2.5", "n", { integer: true })).toBeUndefined();
    expect(numberParam("?n=2", "n", { integer: true })).toBe(2);
  });

  it("replays ?seed=, or draws a fresh seed", () => {
    expect(seedParam("?seed=42", () => 0.5)).toBe(42);
    for (const s of ["", "?seed=", "?seed=-1", "?seed=1.5", "?seed=x"]) expect(seedParam(s, () => 0.5)).toBe(2 ** 31);
  });
});

describe("overlays", () => {
  const el = () => ({ shown: false, classList: { toggle(this: void) { return false; } } });

  it("shows one overlay at a time and hides the controls behind it", () => {
    const toggles: string[] = [];
    const overlay = (name: string) => ({ classList: { toggle: (_: string, on?: boolean) => (on && toggles.push(name), !!on) } });
    const controls = [{ hidden: false }, { hidden: false }];
    const o = createOverlays({ paused: overlay("paused"), over: overlay("over") }, controls);
    expect(o.shown).toBeUndefined();
    expect(o.show("none")).toBe(true);
    expect(controls.map((c) => c.hidden)).toEqual([false, false]);
    expect(o.show("paused")).toBe(true);
    expect(o.show("paused")).toBe(false);
    expect(toggles).toEqual(["paused"]);
    expect(controls.map((c) => c.hidden)).toEqual([true, true]);
    expect(o.shown).toBe("paused");
    expect(createOverlays({ a: el() }).show("a")).toBe(true);
  });

  it("fills a card with a title and one paragraph per line", () => {
    const title = { textContent: null as string | null };
    let children: unknown[] = [];
    fillCard({ createElement: () => ({ textContent: null }) }, title, { replaceChildren: (...n: unknown[]) => void (children = n) }, {
      title: "New best!",
      lines: ["a", "b"],
    });
    expect(title.textContent).toBe("New best!");
    expect(children).toEqual([{ textContent: "a" }, { textContent: "b" }]);
  });

  it("pauses when the page is hidden, until stopped", () => {
    const doc = Object.assign(new EventTarget(), { hidden: false });
    const pause = vi.fn();
    const stop = pauseWhenHidden(doc, pause);
    doc.dispatchEvent(new Event("visibilitychange"));
    doc.hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    stop();
    doc.dispatchEvent(new Event("visibilitychange"));
    expect(pause).toHaveBeenCalledTimes(1);
  });
});
