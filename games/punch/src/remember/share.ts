/**
 * The "Remember Punch" page (its own page, /games/punch/remember/): an invitation for players to
 * share their own thoughts. Nothing is ever posted for them, and the page reads no accounts:
 * each button opens the site with their words, for them to post (or not).
 *
 * THE WORDS TO EDIT are here: the example prompts and the hashtag.
 */

/** Joins everyone's posts together, so people can find each other's. */
export const HASHTAG = "#ForPunch";

/**
 * Starting points, shown clearly as examples (never as posts by real people: no names, no handles,
 * no likes). Tapping one puts it in the box to change. Keep them short enough for X with the link.
 */
export const PROMPTS: readonly string[] = [
  "He held on to what comforted him, and still reached out. I'm trying to do the same.",
  "Thinking of Punch today, and of everyone still finding their place.",
  "A small monkey and his plush taught a lot of us about holding on.",
  "Sometimes slow is brave. Thank you, Punch.",
  "I let a lantern go for Punch today.",
];

export type Network = "x" | "facebook" | "bluesky" | "threads";

/** The message with the hashtag at the end, unless it's already in it. */
export function withHashtag(text: string): string {
  const trimmed = text.trim();
  return trimmed.toLowerCase().includes(HASHTAG.toLowerCase()) ? trimmed : `${trimmed} ${HASHTAG}`.trim();
}

/**
 * Each site's own "share" address, with the words and the game's link filled in.
 * Facebook takes only the link, so the page copies the words first for the player to paste.
 */
export function shareUrl(network: Network, text: string, link: string): string {
  const words = withHashtag(text);
  const q = (params: Record<string, string>) => new URLSearchParams(params).toString();
  switch (network) {
    case "x":
      return `https://x.com/intent/tweet?${q({ text: words, url: link })}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?${q({ u: link })}`;
    case "bluesky":
      return `https://bsky.app/intent/compose?${q({ text: `${words} ${link}` })}`;
    case "threads":
      return `https://www.threads.net/intent/post?${q({ text: `${words} ${link}` })}`;
  }
}

/** X counts any link as 23 characters. */
export const X_LIMIT = 280;
export const xLength = (text: string) => [...withHashtag(text)].length + 1 + 23;

/** The game's own address, from this page's (/games/punch/remember/ → /games/punch/). */
export const gameLink = (pageHref: string) => new URL("../", pageHref).toString();
