import { type Mesh, MeshBuilder, type Scene } from "@babylonjs/core";
import { type EventBus, createEventBus, createStateMachine } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import { type Ball, createBall } from "./ball";
import { type Input, clampInput, isIdle } from "./input";
import { type Cell, type Level, cellCenter } from "./level";
import { FALL_PENALTY_TICKS, hasFallen, touchesCoin } from "./rules";
import { type Block, createTerrain } from "./terrain";

/** ready: waiting for the first input, clock stopped. playing: clock running. won: every coin taken. */
export type Phase = "ready" | "playing" | "won";

export interface WorldEvents {
  started: { tick: number };
  coin: { tick: number; left: number };
  fell: { tick: number };
  won: { tick: number; timeTicks: number };
}

export interface WorldOptions {
  /** One of LEVELS; tests also pass small ones. */
  level: Level;
  /** Put coins on these blocks instead of the level's. Tests use it. */
  coinCells?: readonly Cell[];
}

export interface Coin {
  mesh: Mesh;
  collected: boolean;
}

export interface World {
  readonly ball: Mesh;
  readonly blocks: readonly Block[];
  readonly coins: readonly Coin[];
  readonly coinsLeft: number;
  readonly phase: Phase;
  /** The run's time so far: ticks played plus fall penalties. */
  readonly timeTicks: number;
  readonly falls: number;
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. Does nothing once the level is won: the game stops. */
  step(tick: number, input: Input): void;
  /** Removes this world's meshes and bodies from the scene, e.g. before a restart. */
  dispose(): void;
}

/** Coins float this far above their block's top. */
const COIN_LIFT = 0.6;

/** Builds a level: its blocks, the ball on its start block, and its coins. Nothing is random. */
export function createWorld(scene: Scene, physics: FixedStepPhysics, { level, coinCells }: WorldOptions): World {
  const terrain = createTerrain(scene, level);
  const ball: Ball = createBall(scene, level, physics.stepMs);
  const cells = coinCells ?? level.coins;
  const coins: Coin[] = cells.map((cell) => {
    const mesh = MeshBuilder.CreateCylinder(`coin-${cell.col}-${cell.row}`, { diameter: 0.7, height: 0.12 }, scene);
    const { x, z } = cellCenter(level, cell);
    mesh.position.set(x, cell.height + COIN_LIFT, z);
    mesh.rotation.x = Math.PI / 2;
    return { mesh, collected: false };
  });

  const events = createEventBus<WorldEvents>();
  let currentTick = 0;
  let timeTicks = 0;
  let falls = 0;
  let coinsLeft = coins.length;
  let respawning = false;
  const phase = createStateMachine<Phase, "start" | "finish">({
    initial: "ready",
    transitions: { ready: { start: "playing" }, playing: { finish: "won" }, won: {} },
    onTransition: ({ to }) => {
      if (to === "playing") events.emit("started", { tick: currentTick });
      else events.emit("won", { tick: currentTick, timeTicks });
    },
  });

  const collectCoins = () => {
    for (const coin of coins) {
      if (coin.collected || !touchesCoin(ball.mesh.position, coin.mesh.position)) continue;
      coin.collected = true;
      coin.mesh.setEnabled(false);
      coinsLeft--;
      events.emit("coin", { tick: currentTick, left: coinsLeft });
    }
  };

  return {
    ball: ball.mesh,
    blocks: terrain.blocks,
    coins,
    events,
    get coinsLeft() {
      return coinsLeft;
    },
    get phase() {
      return phase.state;
    },
    get timeTicks() {
      return timeTicks;
    },
    get falls() {
      return falls;
    },
    step(tick, rawInput) {
      if (phase.state === "won") return; // the level is over: freeze everything (iss-c3v3dft)
      currentTick = tick;
      const input = clampInput(rawInput);
      if (phase.state === "ready" && !isIdle(input)) phase.send("start");
      if (phase.state === "playing") {
        timeTicks++;
        ball.control(input);
      }
      physics.step();
      if (respawning) {
        ball.settle();
        respawning = false;
      }
      ball.observe();
      if (phase.state === "ready") return;
      if (hasFallen(ball.mesh.position.y)) {
        falls++;
        timeTicks += FALL_PENALTY_TICKS;
        events.emit("fell", { tick });
        ball.respawn(ball.lastSafe);
        respawning = true;
        return;
      }
      collectCoins();
      if (coinsLeft === 0) phase.send("finish");
    },
    dispose() {
      ball.dispose();
      terrain.dispose();
      for (const { mesh } of coins) mesh.dispose();
    },
  };
}
