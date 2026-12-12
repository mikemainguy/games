/**
 * Videos that live on YouTube or PBS, shown in the album through their own players. The player is
 * only created when its slide is opened, and removed when it's left, so nothing loads (or keeps
 * playing) otherwise. Neither ever starts by itself.
 */

/** The 11-character id from any usual YouTube link: watch?v=, youtu.be/, shorts/, embed/, live/. */
export function youtubeId(link: string): string | undefined {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return undefined;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  const id =
    host === "youtu.be"
      ? url.pathname.slice(1)
      : host === "youtube.com" || host === "youtube-nocookie.com"
        ? (url.searchParams.get("v") ?? url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1])
        : undefined;
  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

/** "90", "90s", "1m30s" or "1h2m3s" → seconds. */
const seconds = (t: string | null) => {
  const m = t?.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
};

/** YouTube's privacy-enhanced player (no cookies until it's played), starting where the link says. */
export function youtubeEmbed(link: string): string | undefined {
  const id = youtubeId(link);
  if (!id) return undefined;
  const url = new URL(link);
  const start = seconds(url.searchParams.get("t") ?? url.searchParams.get("start"));
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0${start > 0 ? `&start=${start}` : ""}`;
}

/**
 * PBS's player address. A pbs.org video page's own address doesn't carry the player's id, so this
 * takes what the page's Share → Embed gives: the player link (https://player.pbs.org/…) or the whole
 * <iframe …> snippet. Autoplay is always turned off.
 */
export function pbsEmbed(link: string): string | undefined {
  const src = link.trim().startsWith("<") ? link.match(/src\s*=\s*["']([^"']+)["']/i)?.[1] : link.trim();
  let url: URL;
  try {
    url = new URL((src ?? "").replace(/^\/\//, "https://"));
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" || url.hostname !== "player.pbs.org") return undefined;
  if (url.searchParams.has("autoplay")) url.searchParams.set("autoplay", "false");
  return url.toString();
}

/** What's wrong with a video link, in words for whoever is editing album.ts; undefined if it's fine. */
export function embedProblem(kind: "youtube" | "pbs", link: string): string | undefined {
  if (kind === "youtube") return youtubeEmbed(link) ? undefined : `Not a YouTube video link: ${link}`;
  if (pbsEmbed(link)) return undefined;
  return /pbs\.org/.test(link)
    ? `For PBS, paste the embed link from the video's Share → Embed (https://player.pbs.org/…), not the page address: ${link}`
    : `Not a PBS player link: ${link}`;
}
