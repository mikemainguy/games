import { Color3, DirectionalLight, HemisphericLight, type Scene, Vector3 } from "@babylonjs/core";
import type { Looks } from "./looks";
import { type Rgb, lerp, lerpRgb, smoothstep } from "./pose";

const NOON: Rgb = [1, 0.96, 0.88];
const GOLDEN: Rgb = [1, 0.66, 0.42];
const DUSK: Rgb = [0.75, 0.45, 0.5];

export interface Daylight {
  /**
   * `day`: how far the story has come (0–1): the sun turns golden as the last friends join.
   * `dusk`: 0–1 into the evening, once the whole troop is with Punch; the day sky fades to the dusk sky behind it.
   */
  update(day: number, dusk: number): void;
  readonly sun: DirectionalLight;
  readonly sky: HemisphericLight;
}

/** Sunlight that warms through the afternoon and dims into evening. */
export function createDaylight(scene: Scene, looks: Looks): Daylight {
  const sky = new HemisphericLight("sky-light", new Vector3(0, 1, 0), scene);
  sky.groundColor = new Color3(0.35, 0.3, 0.28);
  const sun = new DirectionalLight("sun", new Vector3(-0.5, -0.8, 0.4), scene);
  sun.position = new Vector3(10, 20, -8);
  const set = (light: DirectionalLight | HemisphericLight, rgb: Rgb) => light.diffuse.set(rgb[0], rgb[1], rgb[2]);

  const daylight: Daylight = {
    sun,
    sky,
    update(day, dusk) {
      const golden = smoothstep(0.6, 1, day);
      set(sun, lerpRgb(lerpRgb(NOON, GOLDEN, golden), DUSK, dusk));
      sun.intensity = lerp(lerp(1.1, 0.95, golden), 0.3, dusk);
      sky.intensity = lerp(lerp(0.75, 0.6, golden), 0.32, dusk);
      looks.daySky.visibility = 1 - dusk;
      looks.daySky.isVisible = dusk < 0.999;
    },
  };
  daylight.update(0, 0);
  return daylight;
}
