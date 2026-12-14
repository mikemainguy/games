import { keyEvent as key } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createChicks } from "../src/sim/chicks";
import { rested } from "../src/sim/flight";
import { startErrands } from "../src/sim/errands";
import { MILL_ROAD, PLACES } from "../src/sim/layout";
import { signalAt } from "../src/sim/signal";
import { homeSpot } from "../src/view/chickModels";
import { picketSpots } from "../src/view/fences";
import { CHICK_LINES, DELIVERY_LINES, chicksText, createToasts, crossingText, doneLines, errandText, flapsText } from "../src/view/hud";
import { createKeyboardInput } from "../src/view/keyboard";
import { errandTarget } from "../src/view/markers";
import { FLAP_RATE, clipRate, henMotion } from "../src/view/motion";
import { easeAngle, follow, lerp, wrapAngle } from "../src/view/pose";
import { alphaBehind, createSteering } from "../src/view/steering";

describe("keys", () => {
  it("turn with Left and Right, walk with Up and Down, flap with Space", () => {
    const target = new EventTarget();
    const kb = createKeyboardInput(target);
    expect(kb.read()).toEqual({ x: 0, z: 0, flap: false });
    const space = key("keydown", " ");
    target.dispatchEvent(space);
    target.dispatchEvent(key("keydown", "ArrowUp"));
    expect(space.defaultPrevented).toBe(true); // Space never scrolls the page
    expect(kb.read()).toEqual({ x: 0, z: 1, flap: true });
    target.dispatchEvent(new Event("blur"));
    expect(kb.read()).toEqual({ x: 0, z: 0, flap: false });
    kb.dispose();
  });

  it("steer: Right turns her clockwise, Up walks the way she faces, and the camera sits behind", () => {
    const s = createSteering(0);
    expect(s.step({ x: 0, z: 1, flap: false }, 16)).toMatchObject({ x: 0, z: 1 });
    s.step({ x: 1, z: 0, flap: true }, 500);
    expect(s.heading).toBeCloseTo(1.5);
    expect(s.step({ x: 0, z: 1, flap: false }, 16).x).toBeCloseTo(Math.sin(1.5));
    s.reset(0);
    expect(s.heading).toBe(0);
    expect(alphaBehind(0)).toBeCloseTo(-Math.PI / 2);
  });
});

describe("the HUD's words", () => {
  const chicks = createChicks([{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }]);
  it("say what to do now: deliver, go back for what she dropped, bring the chicks home", () => {
    const e = startErrands();
    expect(errandText(e, chicks)).toMatch(/^Take the letter to Barnaby/);
    e.dropped = { x: 0, y: 0, z: 0 };
    expect(errandText(e, chicks)).toMatch(/^You dropped the letter/);
    e.index = 3;
    expect(errandText(e, chicks)).toBe("Bring the 2 chicks home to the coop.");
    expect(errandText(e, [chicks[0]!])).toBe("Bring the last chick home to the coop.");
    expect(errandText(e, [{ ...chicks[0]!, state: "home" }])).toBe("");
    expect(DELIVERY_LINES).toHaveLength(3);
    expect(CHICK_LINES.joined).toMatch(/Peep/);
  });

  it("count chicks and flaps, and read the signal only at the crosswalk", () => {
    expect(chicksText([{ ...chicks[0]!, state: "following" }, chicks[1]!])).toBe("Chicks: 1 with you · 0 home · 1 to find");
    expect(flapsText({ ...rested(), flaps: 1 })).toBe("Flaps ●○○");
    const at = { x: 0, y: 0, z: MILL_ROAD.z0 - 1 };
    expect(crossingText(at, signalAt(0))).toBe("Wait for the walk sign");
    expect(crossingText(at, signalAt(18 * 60))).toBe("Walk sign: cross now");
    expect(crossingText({ ...at, x: 30 }, signalAt(0))).toBe("");
    expect(doneLines(0)[1]).toMatch(/Not a single bump/);
    expect(doneLines(1)[1]).toMatch(/1 time,/);
    expect(doneLines(3)[1]).toMatch(/3 times/);
  });

  it("toasts show a while, then fade", () => {
    const t = createToasts();
    t.show("Bwaak!", 1000);
    expect(t.text).toBe("Bwaak!");
    t.update(700);
    expect(t.opacity).toBeCloseTo(0.5);
    t.update(400);
    expect(t.text).toBe("");
  });
});

describe("motion and markers", () => {
  it("picks her clip: wingbeats after a flap, gliding in the air, walking at her speed", () => {
    const still = { speed: 0, grounded: true, dazed: false };
    expect(henMotion(still)).toBe("idle");
    expect(henMotion({ ...still, turn: 2 })).toBe("walk");
    expect(henMotion({ ...still, speed: 2 })).toBe("walk");
    expect(henMotion({ ...still, grounded: false })).toBe("air");
    expect(henMotion({ ...still, dazed: true })).toBe("hit");
    expect(henMotion({ ...still, grounded: false, flapping: true })).toBe("flap");
    expect(henMotion({ ...still, dazed: true, flapping: true })).toBe("hit");
    expect(henMotion({ ...still, carrying: true })).toBe("carry"); // head up, no pecking at what she holds
    expect(henMotion({ ...still, speed: 2, carrying: true })).toBe("walk");
    expect(clipRate("walk", 30)).toBe(2.4);
    expect(clipRate("walk", 0)).toBe(0.7);
    expect(clipRate("idle", 3)).toBe(1);
    expect(clipRate("flap", 0)).toBe(FLAP_RATE);
  });

  it("aims at what she dropped, else who it's for, else nowhere", () => {
    const e = startErrands();
    expect(errandTarget(e)).toEqual(PLACES.barnaby);
    e.dropped = { x: 1, y: 0, z: 2 };
    expect(errandTarget(e)).toEqual({ x: 1, y: 0, z: 2 });
    expect(errandTarget({ ...e, dropped: undefined, index: 3 })).toBeUndefined();
  });

  it("stands fence pickets along a fence, and home chicks in a row", () => {
    const along = picketSpots({ name: "f", kind: "fence", x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 0.2 });
    expect(along).toHaveLength(6);
    expect(along[0]!.z).toBeCloseTo(0.1);
    const across = picketSpots({ name: "f", kind: "fence", x0: 0, x1: 0.2, y0: 0, y1: 1, z0: 0, z1: 1 });
    expect(across[0]!.x).toBeCloseTo(0.1);
    expect(homeSpot(1).x - homeSpot(0).x).toBeCloseTo(0.5);
  });

  it("eases and wraps angles", () => {
    expect(lerp(0, 10, 0.25)).toBe(2.5);
    expect(follow(100, 100)).toBeCloseTo(1 - Math.exp(-1));
    expect(wrapAngle(3 * Math.PI)).toBeCloseTo(-Math.PI);
    expect(easeAngle(3, -3, 1)).toBeCloseTo(-3 + 2 * Math.PI); // the short way round
  });
});
