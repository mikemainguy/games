import { SETTINGS } from "./settings";

export type Switches = typeof SETTINGS.switches;

/** The start-up switches: the settings file's, with the URL's on top for one run (`?debug`). */
export function readSwitches(search: string, base: Switches = SETTINGS.switches): Switches {
  return { debug: base.debug || new URLSearchParams(search).has("debug") };
}
