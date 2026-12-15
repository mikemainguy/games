import { SETTINGS } from "./settings";

export type Switches = typeof SETTINGS.switches;

/** The start-up switches: the settings file's, with the URL's on top for one run (`?physics` or `?scripted`, and `?debug`). */
export function readSwitches(search: string, base: Switches = SETTINGS.switches): Switches {
  const url = new URLSearchParams(search);
  const movement = url.has("physics") ? "physics" : url.has("scripted") ? "scripted" : base.movement;
  return { movement, debug: base.debug || url.has("debug") };
}
