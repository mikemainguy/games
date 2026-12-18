import { type Input, IDLE } from "../src/sim/input";
import { nearestLiftable } from "../src/sim/carry";
import type { World } from "../src/sim/world";

/** One step of a scripted elf: returns the input for this tick, or null when it's done. */
export type Task = (world: World) => Input | null;

const ARRIVE = 0.22;

/** Walks to (x, z), slowing as it arrives; `jump` holds jump all the way (to hop up a step). */
export const go = (x: number, z: number, opts: { jump?: boolean; within?: number } = {}): Task => {
  return (world) => {
    const p = world.elf.mesh.position;
    const [dx, dz] = [x - p.x, z - p.z];
    const d = Math.hypot(dx, dz);
    if (d < (opts.within ?? ARRIVE)) return null;
    const speed = Math.min(1, d * 1.2);
    return { x: (dx / d) * speed, z: (dz / d) * speed, jump: !!opts.jump, grab: false };
  };
};

/** Faces a direction without moving much: one tick of a nudge that way. */
export const face = (x: number, z: number): Task => {
  let done = false;
  return () => {
    if (done) return null;
    done = true;
    return { x: x * 0.3, z: z * 0.3, jump: false, grab: false };
  };
};

/** Presses grab for one tick: picks the nearest thing up, or sets down what it holds. */
export const grab = (): Task => {
  let done = false;
  return () => {
    if (done) return null;
    done = true;
    return { ...IDLE, grab: true };
  };
};

/** Tosses what it holds: grab while walking in (x, z). */
export const toss = (x: number, z: number): Task => {
  let done = false;
  return () => {
    if (done) return null;
    done = true;
    return { x, z, jump: false, grab: true };
  };
};

/** Does nothing for `ticks`. */
export const wait = (ticks: number): Task => {
  let left = ticks;
  return () => (left-- > 0 ? IDLE : null);
};

/** Waits until `cond` holds (or `limit` ticks pass). */
export const until = (cond: (w: World) => boolean, limit = 3600): Task => {
  let left = limit;
  return (w) => (cond(w) || left-- <= 0 ? null : IDLE);
};

/** Runs tasks in order, then idles. A fresh one per run: tasks keep state. */
export function script(...tasks: Task[]) {
  let i = 0;
  return (world: World): Input => {
    while (i < tasks.length) {
      const input = tasks[i]!(world);
      if (input) return input;
      i++;
    }
    return IDLE;
  };
}

/** The tasks repeated for each of `items`. */
export const each = <T>(items: readonly T[], tasks: (item: T, i: number) => Task[]): Task[] => items.flatMap((t, i) => tasks(t, i));

/** Walks to a load (by name) and picks it up, coming at it from `behind` metres further back (+z), clear of its neighbours. */
export const fetch = (name: string, behind = 0): Task[] => {
  let [approach, target]: (Task | undefined)[] = [];
  return [
    (w) => {
      if (!behind) return null;
      const load = w.room.loads.find((l) => l.name === name)!;
      approach ??= go(load.node.position.x, load.node.position.z + behind);
      return approach(w);
    },
    (w) => {
      const load = w.room.loads.find((l) => l.name === name)!;
      target ??= go(load.node.position.x, load.node.position.z, { within: 0.45 });
      return target(w);
    },
    grab(),
  ];
};

/**
 * Pushes a load (by name) toward (x, z) until it's within `within`: gets behind it, then walks through it.
 */
export const push = (name: string, x: number, z: number, within = 0.5, limit = 300): Task => {
  let left = limit;
  return (w) => {
    if (left-- <= 0) return null;
    const load = w.room.loads.find((l) => l.name === name)!;
    const b = load.node.position;
    const [dx, dz] = [x - b.x, z - b.z];
    const d = Math.hypot(dx, dz);
    if (d < within) return null;
    const [ux, uz] = [dx / d, dz / d];
    const p = w.elf.mesh.position;
    const back = load.size + 0.45;
    const [ax, az] = [b.x - ux * back, b.z - uz * back];
    // Off the line behind it: circle round to get there (sideways first, so as not to knock it the wrong way).
    const [ex, ez] = [p.x - b.x, p.z - b.z];
    const along = ex * ux + ez * uz;
    const across = Math.abs(ex * -uz + ez * ux);
    if (along > -back * 0.6 || across > 0.35) {
      let [tx, tz] = [ax - p.x, az - p.z];
      if (along > -back * 0.6) {
        const side = ex * -uz + ez * ux >= 0 ? 1 : -1;
        [tx, tz] = [-uz * side * 1.2 - ux * 0.6 + (b.x - p.x), ux * side * 1.2 - uz * 0.6 + (b.z - p.z)];
      }
      const t = Math.hypot(tx, tz) || 1;
      return { x: tx / t, z: tz / t, jump: false, grab: false };
    }
    return { x: ux * 0.7, z: uz * 0.7, jump: false, grab: false };
  };
};

/** Repeats `make()`'s tasks until `cond` holds. */
export const repeat = (cond: (w: World) => boolean, make: () => Task[], limit = 20): Task => {
  let tasks: Task[] = [];
  let rounds = 0;
  return (w) => {
    for (;;) {
      if (tasks.length === 0) {
        if (cond(w) || rounds++ >= limit) return null;
        tasks = make();
      }
      const input = tasks[0]!(w);
      if (input) return input;
      tasks.shift();
    }
  };
};

/**
 * Picks up one load (by name) from a crowd: walks at it from the front (-z) until it's the one a grab would take,
 * then grabs. Done once it's held or gone (a key goes straight into a pocket), or after `limit` ticks.
 */
export const take = (name: string, limit = 600): Task => {
  let left = limit;
  return (w) => {
    if (left-- <= 0 || w.elf.holding?.name === name) return null;
    const p = w.elf.mesh.position;
    const loads = w.room.loads.filter((l) => !l.gone);
    const i = nearestLiftable(p, loads.map((l) => ({ x: l.node.position.x, y: l.node.position.y, z: l.node.position.z, mass: l.mass })));
    if (loads[i]?.name === name && !w.elf.holding) return { ...IDLE, grab: left % 2 === 0 };
    const target = loads.find((l) => l.name === name);
    if (!target) return null; // gone: pocketed, say
    const b = target.node.position;
    const [tx, tz] = [b.x - p.x, b.z - 0.45 - p.z];
    const d = Math.hypot(tx, tz) || 1;
    const speed = Math.min(0.8, d * 1.5);
    return { x: (tx / d) * speed, z: (tz / d) * speed, jump: false, grab: false };
  };
};
