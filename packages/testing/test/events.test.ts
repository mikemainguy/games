import { describe, expect, it } from "vitest";
import { keyEvent, pointerEvent } from "../src";

describe("test events", () => {
  it("builds cancelable key events and positioned pointer events", () => {
    const k = keyEvent("keydown", "a");
    expect([k.type, (k as Event & { key: string }).key, k.cancelable]).toEqual(["keydown", "a", true]);
    expect(pointerEvent("pointermove", 3, 4)).toMatchObject({ type: "pointermove", clientX: 3, clientY: 4, pointerId: 1 });
    expect(pointerEvent("pointerdown", 0, 0, 7)).toMatchObject({ pointerId: 7 });
  });
});
