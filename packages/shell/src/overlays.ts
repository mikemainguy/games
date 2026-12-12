/** The few DOM features the overlay helpers use, so tests can pass plain objects. */
export interface Toggleable {
  classList: { toggle(token: string, force?: boolean): boolean };
}
export interface Hideable {
  hidden: HTMLElement["hidden"];
}

export interface Overlays<N extends string> {
  /** Shows overlay `name` ("none" for none) and hides the in-game controls behind it. Returns true if it changed. */
  show(name: N | "none"): boolean;
  readonly shown: N | "none" | undefined;
}

/** Exactly one overlay shows at a time (the `.shown` class in shell.css); in-game controls hide while one does. */
export function createOverlays<N extends string>(overlays: Record<N, Toggleable>, controls: readonly Hideable[] = []): Overlays<N> {
  let shown: N | "none" | undefined;
  return {
    get shown() {
      return shown;
    },
    show(name) {
      if (name === shown) return false;
      shown = name;
      for (const [key, element] of Object.entries(overlays) as [N, Toggleable][]) element.classList.toggle("shown", key === name);
      for (const control of controls) control.hidden = name !== "none";
      return true;
    },
  };
}

export interface Card {
  title: string;
  lines: readonly string[];
}

/** Fills a result card: the title, then one paragraph per line. */
export function fillCard(
  doc: { createElement(tag: "p"): { textContent: string | null } },
  title: { textContent: string | null },
  lines: { replaceChildren(...nodes: never[]): void },
  card: Card,
): void {
  title.textContent = card.title;
  lines.replaceChildren(...(card.lines.map((line) => Object.assign(doc.createElement("p"), { textContent: line })) as never[]));
}

/** Calls `pause` whenever the page is hidden (another tab, a locked phone). Returns a function that stops it. */
export function pauseWhenHidden(doc: Pick<Document, "addEventListener" | "removeEventListener" | "hidden">, pause: () => void): () => void {
  const onChange = () => {
    if (doc.hidden) pause();
  };
  doc.addEventListener("visibilitychange", onChange);
  return () => doc.removeEventListener("visibilitychange", onChange);
}
