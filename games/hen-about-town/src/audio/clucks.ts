/**
 * Mabel's voice. Walking about, she clucks now and then: a phrase of her calm clucking every CLUCK_GAP seconds.
 * While she's rolling (a bump's tumble, physics movement), she squawks angrily in a loop; once she's up, that
 * fades over ANGRY_FADE and her calm clucking comes back.
 */
import { SETTINGS } from "../settings";

/** What her clucks play through; the audio backend implements it. */
export interface CluckAudio {
  /** How many phrases her calm clucking has. */
  readonly phrases: number;
  /** Plays one phrase of her calm clucking. */
  phrase(i: number): void;
  /** Her angry loop: in quickly, or out over ANGRY_FADE. Either cuts a calm phrase she's in. */
  angry(on: boolean): void;
}

/** Seconds from one calm cluck to the next: somewhere in this range, each time. */
export const CLUCK_GAP: [number, number] = SETTINGS.audio.cluckGap;
/** Seconds her angry loop takes to fade once she's up. */
export const ANGRY_FADE = SETTINGS.audio.angryFade;

export interface Clucks {
  /** Per frame: whether she's rolling, and `seconds` since the last (0 while paused). */
  update(rolling: boolean, seconds: number): void;
}

export function createClucks(out: CluckAudio, random: () => number = Math.random): Clucks {
  const gap = () => CLUCK_GAP[0] + random() * (CLUCK_GAP[1] - CLUCK_GAP[0]);
  let wait = gap();
  let angry = false;
  return {
    update(rolling, seconds) {
      if (rolling !== angry) {
        angry = rolling;
        out.angry(rolling);
        wait = ANGRY_FADE + gap(); // once she's up: after the squawking has died away
      }
      if (angry || seconds <= 0 || out.phrases === 0) return;
      wait -= seconds;
      if (wait > 0) return;
      out.phrase(Math.min(out.phrases - 1, Math.floor(random() * out.phrases)));
      wait = gap();
    },
  };
}
