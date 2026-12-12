import { describe, expect, it } from "vitest";
import { screenToWorld } from "@g/shell";
import { DROP_GAP, DROP_GAP_RANGE, VIEW_STEP, dropGapFor, viewTurnForKey } from "../src/view/controls";
import { CAMERA_ALPHA } from "../src/view/view";

const press = { turn: 1, drop: true } as const;

// screenToWorld lives in @g/shell; these pin it to Teeter's camera.
describe("screen to world", () => {
  it("keeps screen right as +x and up as +z from the starting view, and passes presses through", () => {
    expect(screenToWorld({ x: 1, z: 0, ...press }, CAMERA_ALPHA)).toEqual({ x: 1, z: 0, ...press });
    expect(screenToWorld({ x: 0, z: 1, ...press }, CAMERA_ALPHA)).toEqual({ x: 0, z: 1, ...press });
  });

  it("turns with the camera: from the opposite side, up moves toward -z", () => {
    const behind = screenToWorld({ x: 0, z: 1, turn: 0, drop: false }, CAMERA_ALPHA + Math.PI);
    expect(behind).toEqual({ x: 0, z: -1, turn: 0, drop: false });
    const quarter = screenToWorld({ x: 1, z: 0, turn: 0, drop: false }, CAMERA_ALPHA + Math.PI / 2);
    expect(Math.hypot(quarter.x, quarter.z)).toBeCloseTo(1);
    expect(quarter.x).toBeCloseTo(0);
  });
});

describe("view keys and drop height", () => {
  it("turns the view with Z and C", () => {
    expect(["z", "Z", "c", "q", "Enter"].map(viewTurnForKey)).toEqual([-1, -1, 1, undefined, undefined]);
    expect(VIEW_STEP).toBeCloseTo(Math.PI / 4);
  });

  it("drops from higher on a desktop than a phone, and lets ?drop= override within range", () => {
    expect(dropGapFor("", "keys")).toBe(DROP_GAP.keys);
    expect(dropGapFor("", "touch")).toBe(DROP_GAP.touch);
    expect(DROP_GAP.keys).toBeGreaterThan(DROP_GAP.touch);
    expect(dropGapFor("?drop=1.1", "touch")).toBe(1.1);
    expect(dropGapFor("?drop=99", "keys")).toBe(DROP_GAP_RANGE[1]);
    expect(dropGapFor("?drop=0", "keys")).toBe(DROP_GAP_RANGE[0]);
    expect(dropGapFor("?drop=high", "keys")).toBe(DROP_GAP.keys);
  });
});
