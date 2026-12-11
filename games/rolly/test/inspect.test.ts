import { describe, expect, it } from "vitest";
import { INSPECT_MODES, isInspectKey, nextInspectMode, normalColors } from "../src/view/inspect";

describe("mesh inspector", () => {
  it("cycles off, wireframe, normals with M", () => {
    expect(isInspectKey("m")).toBe(true);
    expect(isInspectKey("M")).toBe(true);
    expect(isInspectKey("n")).toBe(false);
    expect(INSPECT_MODES.map(nextInspectMode)).toEqual(["wireframe", "normals", "off"]);
  });

  it("colours a vertex by its normal", () => {
    expect(normalColors([0, 1, 0, -1, 0, 0])).toEqual([0.5, 1, 0.5, 1, 0, 0.5, 0.5, 1]);
  });
});
