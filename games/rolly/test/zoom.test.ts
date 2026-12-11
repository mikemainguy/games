import { describe, expect, it } from "vitest";
import { CAMERA_RADIUS, MAX_RADIUS, MIN_RADIUS, zoomByKey, zoomByWheel } from "../src/view/zoom";

describe("zoom", () => {
  it("zooms in on scroll up and out on scroll down, within limits", () => {
    expect(zoomByWheel(CAMERA_RADIUS, -100)).toBeLessThan(CAMERA_RADIUS);
    expect(zoomByWheel(CAMERA_RADIUS, 100)).toBeGreaterThan(CAMERA_RADIUS);
    expect(zoomByWheel(CAMERA_RADIUS, -1e5)).toBe(MIN_RADIUS);
    expect(zoomByWheel(CAMERA_RADIUS, 1e5)).toBe(MAX_RADIUS);
  });

  it("zooms with + and -, resets with 0, and ignores other keys", () => {
    expect(zoomByKey(CAMERA_RADIUS, "+")).toBeLessThan(CAMERA_RADIUS);
    expect(zoomByKey(CAMERA_RADIUS, "=")).toBe(zoomByKey(CAMERA_RADIUS, "+"));
    expect(zoomByKey(CAMERA_RADIUS, "-")).toBeGreaterThan(CAMERA_RADIUS);
    expect(zoomByKey(CAMERA_RADIUS, "_")).toBe(zoomByKey(CAMERA_RADIUS, "-"));
    expect(zoomByKey(MIN_RADIUS, "+")).toBe(MIN_RADIUS);
    expect(zoomByKey(5, "0")).toBe(CAMERA_RADIUS);
    expect(zoomByKey(5, "r")).toBeUndefined();
  });
});
