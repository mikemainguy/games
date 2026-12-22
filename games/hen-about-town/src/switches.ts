import { SETTINGS } from "./settings";

export type Switches = typeof SETTINGS.switches;

/** The start-up switches: the settings file's, with the URL's on top for one run (`?debug`, `?touch`). */
export function readSwitches(search: string, base: Switches = SETTINGS.switches): Switches {
  const params = new URLSearchParams(search);
  return { debug: base.debug || params.has("debug"), touch: base.touch || params.has("touch") };
}
