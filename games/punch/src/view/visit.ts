import type { StoryMode } from "./story";

/** Set once Punch's story has been told on this device (dec-xy9rrg6). */
export const STORY_TOLD = "for-punch:story-told";

type Store = Pick<Storage, "getItem" | "setItem">;

/**
 * A first visit plays Punch's story; once it has been told on this device, visits start in free play
 * (the title card offers the story again). `?story=1` or `?story=0` chooses one, e.g. to test it.
 */
export function visitMode(search: string, store?: Store): StoryMode {
  const chosen = new URLSearchParams(search).get("story");
  if (chosen === "1") return "story";
  if (chosen === "0") return "free";
  try {
    return store?.getItem(STORY_TOLD) ? "free" : "story";
  } catch {
    return "story"; // storage blocked: tell the story
  }
}

/** The story has reached its end: the next visit starts in free play. */
export function rememberStoryTold(store?: Store): void {
  try {
    store?.setItem(STORY_TOLD, "1");
  } catch {
    // storage blocked (private browsing): the story is simply offered again next time
  }
}

/** The browser's localStorage, if it's allowed here. */
export function deviceStore(): Store | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
