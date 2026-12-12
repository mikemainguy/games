import { describe, expect, it } from "vitest";
import { HASHTAG, PROMPTS, X_LIMIT, gameLink, shareUrl, withHashtag, xLength } from "../src/remember/share";

const link = "https://games.example/games/punch/";

describe("the Remember Punch page", () => {
  it("adds the hashtag once, wherever and however it's already written", () => {
    expect(withHashtag("  Thank you, Punch. ")).toBe(`Thank you, Punch. ${HASHTAG}`);
    expect(withHashtag("#forpunch thank you")).toBe("#forpunch thank you");
    expect(withHashtag("")).toBe(HASHTAG);
  });

  it("opens each site's own share page with the words and the game's link, posting nothing itself", () => {
    const x = new URL(shareUrl("x", "Sometimes slow is brave.", link));
    expect(x.origin + x.pathname).toBe("https://x.com/intent/tweet");
    expect(x.searchParams.get("text")).toBe(`Sometimes slow is brave. ${HASHTAG}`);
    expect(x.searchParams.get("url")).toBe(link);
    const bsky = new URL(shareUrl("bluesky", "Hi & bye", link));
    expect(bsky.searchParams.get("text")).toBe(`Hi & bye ${HASHTAG} ${link}`);
    expect(new URL(shareUrl("threads", "Hi", link)).searchParams.get("text")).toBe(`Hi ${HASHTAG} ${link}`);
    const fb = new URL(shareUrl("facebook", "Hi", link));
    expect(fb.searchParams.get("u")).toBe(link); // Facebook takes only the link: the page copies the words
  });

  it("offers example prompts that fit on X with the hashtag and link, and finds the game from its own address", () => {
    expect(PROMPTS.length).toBeGreaterThanOrEqual(3);
    for (const prompt of PROMPTS) expect(xLength(prompt), prompt).toBeLessThanOrEqual(X_LIMIT);
    expect(xLength("a".repeat(300))).toBeGreaterThan(X_LIMIT);
    expect(gameLink("https://games.example/games/punch/remember/")).toBe(link);
    expect(gameLink("https://games.example/games/punch/remember/index.html")).toBe(link);
  });
});
