import type { AnimationGroup } from "@babylonjs/core";

export interface Player {
  readonly names: string[];
  /** The clip playing, or null when stopped. */
  readonly current: string | null;
  speed: number;
  loop: boolean;
  /** Stops whatever is playing and plays this clip from the start. */
  play(name: string): void;
  /** Stops every clip and returns the model to its rest pose. */
  stop(): void;
}

/** Plays one animation group at a time: the glTF loader starts them all at once by default. */
export function createPlayer(groups: AnimationGroup[]): Player {
  let current: AnimationGroup | null = null;
  let speed = 1;
  let loop = true;
  const stopAll = () => {
    for (const g of groups) g.stop();
    for (const g of groups) g.reset();
  };
  stopAll();
  const start = (g: AnimationGroup) => {
    g.start(loop, speed, g.from, g.to);
  };

  return {
    names: groups.map((g) => g.name),
    get current() {
      return current?.name ?? null;
    },
    get speed() {
      return speed;
    },
    set speed(value: number) {
      speed = value;
      if (current) current.speedRatio = value;
    },
    get loop() {
      return loop;
    },
    set loop(value: boolean) {
      loop = value;
      if (current) current.loopAnimation = value;
    },
    play(name) {
      const g = groups.find((x) => x.name === name);
      if (!g) throw new Error(`No animation named "${name}"`);
      stopAll();
      current = g;
      start(g);
    },
    stop() {
      stopAll();
      current = null;
    },
  };
}
