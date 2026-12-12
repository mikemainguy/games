// Browser entry point for the "Remember Punch" page: wiring only. The words and links are in share.ts (tested).
import { type Network, PROMPTS, X_LIMIT, gameLink, shareUrl, withHashtag, xLength } from "./share";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const box = $<HTMLTextAreaElement>("message");
const count = $("count");
const note = $("note");
const link = gameLink(location.href);

const prompts = $("prompts");
for (const prompt of PROMPTS) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "prompt";
  button.textContent = prompt;
  button.addEventListener("click", () => {
    box.value = prompt;
    box.dispatchEvent(new Event("input"));
    box.focus();
  });
  prompts.append(button);
}

const update = () => {
  const over = xLength(box.value) - X_LIMIT;
  count.textContent = over > 0 ? `${over} characters too long for X` : "";
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-share], #copy, #native")) b.disabled = box.value.trim() === "";
};
box.addEventListener("input", update);
update();

const say = (text: string) => {
  note.textContent = text;
};
const copy = async () => {
  try {
    await navigator.clipboard.writeText(`${withHashtag(box.value)} ${link}`);
    return true;
  } catch {
    return false;
  }
};

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-share]")) {
  button.addEventListener("click", async () => {
    const network = button.dataset.share as Network;
    if (network === "facebook") say((await copy()) ? "Your words are copied: paste them into Facebook's post box." : "Copy your words first, then paste them into Facebook.");
    window.open(shareUrl(network, box.value, link), "_blank", "noopener");
  });
}
$("copy").addEventListener("click", async () => say((await copy()) ? "Copied, with the hashtag and the game's link." : "Couldn't copy here: select the text and copy it yourself."));

// The phone's own share sheet (it includes Instagram), where there is one.
const native = $<HTMLButtonElement>("native");
native.hidden = typeof navigator.share !== "function";
native.addEventListener("click", () => {
  navigator.share({ text: withHashtag(box.value), url: link }).catch(() => {}); // closing the sheet isn't an error
});
$<HTMLAnchorElement>("play").href = link;
