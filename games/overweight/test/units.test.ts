import { describe, expect, it } from "vitest";
import { BOXES } from "../src/view/dress";
import { kgOf, poundsOf, weightText } from "../src/sim/units";

describe("weights in pounds", () => {
  it("shows the sim's kilograms as whole pounds", () => {
    expect(poundsOf(19)).toBe(42);
    expect(weightText(30)).toBe("66 lbs"); // the elf
    expect(weightText(20)).toBe("44 lbs"); // the most it can lift
    expect(weightText(0.5)).toBe("1 lb");
    expect(weightText(kgOf(52))).toBe("52 lbs"); // the Weigh Station's allowance, set in pounds
  });

  it("labels every box, but not sticks, the match, the key or the snowball", () => {
    for (const kind of ["crate", "present", "ice", "sack"] as const) expect(BOXES.has(kind)).toBe(true);
    for (const kind of ["stick", "match", "key", "snowball"] as const) expect(BOXES.has(kind)).toBe(false);
  });
});
