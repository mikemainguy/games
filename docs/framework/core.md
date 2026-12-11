# @g/core

Deterministic foundations for sim code: no wall clock and no `Math.random`, which lint enforces in core and in every game's `src/sim/`. Core itself uses no Babylon at all. Game sim code may use headless Babylon (scenes, nodes, maths, physics) but not rendering (dec-92zry1n).

```ts
import { createRng, createFixedStepper, createStateMachine, createEventBus } from "@g/core";
```

## The rule that ties it together

**Same seed + same inputs = same result** (pri-t6n2ecr). The sim never measures time or makes up randomness. It receives:
- a **tick number** from the fixed stepper (time), and
- an **`Rng`** created from a seed (randomness).

The view layer is the only place that reads real time (`requestAnimationFrame`) and feeds it to the stepper.

## createRng(seed): seeded randomness

```ts
const rng = createRng(12345);
rng.next();                    // float in [0, 1)
rng.int(0, 6);                 // integer in [0, 6): 0..5
rng.range(-1, 1);              // float in [-1, 1)
rng.pick(["red", "blue"]);     // one element

const saved = rng.getState();  // snapshot, e.g. for a replay or a network sync
const resumed = createRng(saved); // continues the exact same sequence
```

- Algorithm: mulberry32. A golden test locks its output, so changing it is a deliberate, breaking decision.
- `int`, `range` and `pick` throw a `RangeError` on empty ranges or an empty array.
- Use one `Rng` per independent stream (e.g. level generation vs. enemy AI) if you want one to stay stable when the other changes.

## createFixedStepper({ stepMs }): fixed-timestep loop

```ts
const stepper = createFixedStepper({ stepMs: 1000 / 60 }); // 60 sim ticks per second

// In the view layer (the only code allowed to read real time):
let last = performance.now();
function frame(now: number) {
  const { alpha } = stepper.advance(now - last, (tick) => world.step(tick));
  last = now;
  view.render(alpha); // interpolate between the previous and current sim state
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

- `advance(elapsedMs, step)` runs `step(tick)` once per whole `stepMs` of accumulated time and returns `{ steps, alpha, droppedMs }`.
- Tick counts depend only on total elapsed time, not on how it was split into frames.
- `maxStepsPerAdvance` (default 5) stops a long stall (e.g. a background tab) from running hundreds of ticks at once: the excess is reported in `droppedMs` and discarded.
- In tests, call `advance(stepMs, step)` directly. No timers needed.

## createStateMachine({ initial, transitions }): game phases

```ts
type Phase = "menu" | "playing" | "over";
type PhaseEvent = "start" | "die" | "restart";

const phase = createStateMachine<Phase, PhaseEvent>({
  initial: "menu",
  transitions: {
    menu: { start: "playing" },
    playing: { die: "over" },
    over: { restart: "playing" },
  },
  onTransition: ({ from, to, event }) => bus.emit("phaseChanged", { from, to }),
});

phase.send("start"); // true, now "playing"
phase.send("start"); // false: "playing" has no "start" transition, nothing changes
phase.can("die");    // true
phase.state;         // "playing"
```

## createEventBus<Events>(): typed events

```ts
interface GameEvents {
  scored: { points: number };
  gameOver: undefined;
}

const bus = createEventBus<GameEvents>();
const off = bus.on("scored", ({ points }) => hud.addScore(points));
bus.emit("scored", { points: 10 }); // handlers run synchronously, in subscription order
off();                              // unsubscribe
```

- Use it for sim → view notifications (sounds, particles, HUD). The view must never write sim state back through it.
- Subscribing or unsubscribing during an emit takes effect from the next emit.
