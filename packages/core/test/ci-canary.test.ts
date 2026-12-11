import { expect, it } from "vitest";

// Deliberately failing: proves CI rejects a PR with a broken test (iss-7hwt65g). Never merge.
it("fails on purpose", () => {
  expect(1 + 1).toBe(3);
});
