import { describe, expect, it } from "vitest";
import { STORY_TOLD, deviceStore, rememberStoryTold, visitMode } from "../src/view/visit";

const memoryStore = () => {
  const items = new Map<string, string>();
  return { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) };
};
const blocked = {
  getItem: (): string | null => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

describe("a visit", () => {
  it("plays Punch's story first, then free play once it has been told on this device", () => {
    const store = memoryStore();
    expect(visitMode("", store)).toBe("story");
    rememberStoryTold(store);
    expect(store.getItem(STORY_TOLD)).toBe("1");
    expect(visitMode("", store)).toBe("free");
    expect(visitMode("?story=1", store)).toBe("story"); // chosen in the address, e.g. to test it
    expect(visitMode("?story=0", memoryStore())).toBe("free");
  });

  it("tells the story when storage is blocked or missing, and doesn't fail remembering", () => {
    expect(visitMode("", blocked)).toBe("story");
    expect(visitMode("", undefined)).toBe("story");
    expect(() => rememberStoryTold(blocked)).not.toThrow();
    expect(() => deviceStore()).not.toThrow();
  });
});
