import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { type EventBus, createEventBus, createRng } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import { DAZE_TICKS, SAFE_TICKS, bumpedBy, knockback } from "./bump";
import { type Chick, chickStep, chicksHome, createChicks, recordTrail, scatter } from "./chicks";
import { type Errands, type Item, drop, errandStep, errandsDone, startErrands } from "./errands";
import { FLAP_RISE, type Stamina, flapStep, glide, rested } from "./flight";
import { type Hen, HEN_RADIUS, WALK_SPEED, createHen } from "./hen";
import { type Input, clampInput } from "./input";
import { BOUNDS, BOXES, type Box, CHICK_SPOTS, START, type Vec3, groundAt } from "./layout";
import { type Signal, signalAt } from "./signal";
import { type Traffic, type Vehicle, createTraffic } from "./traffic";

export type Phase = "playing" | "done";

export interface WorldEvents {
  flap: { tick: number };
  bump: { tick: number; at: Vec3; by: Vehicle };
  honk: { vehicle: Vehicle };
  delivered: { index: number };
  pickedUp: { item: Item };
  chickJoined: { chick: number };
  chickHome: { chick: number };
  chickBumped: { chick: number };
  done: { tick: number; bumps: number };
}

export interface WorldOptions {
  seed: number;
}

export interface World {
  readonly hen: Hen;
  /** The static boxes' meshes, in BOXES order, and the ground: the view dresses them. */
  readonly boxes: readonly { box: Box; mesh: Mesh }[];
  readonly ground: Mesh;
  readonly vehicles: readonly Vehicle[];
  readonly chicks: readonly Chick[];
  readonly errands: Readonly<Errands>;
  readonly stamina: Readonly<Stamina>;
  /** The crosswalk signal, as of the last tick. */
  readonly signal: Signal;
  /** Ticks of daze left after a bump: she can't walk or flap. */
  readonly dazed: number;
  readonly bumps: number;
  readonly phase: Phase;
  readonly events: EventBus<WorldEvents>;
  /** One sim tick: apply input, step physics, then apply the rules. */
  step(tick: number, input: Input): void;
  dispose(): void;
}

/** Traffic runs this long before the day starts, so the roads are already busy. */
export const WARM_TICKS = 40 * 60;
/** Her trail is kept this long (points): enough for every chick to follow. */
const TRAIL_POINTS = 40;
const DT = 1 / 60;

export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed }: WorldOptions): World {
  const statics: PhysicsAggregate[] = [];
  const solid = (mesh: Mesh) => statics.push(new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: 0.5, restitution: 0 }, scene));
  const ground = MeshBuilder.CreateBox("ground", { width: BOUNDS.x1 - BOUNDS.x0 + 20, height: 1, depth: BOUNDS.z1 - BOUNDS.z0 + 20 }, scene);
  ground.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, -0.5, (BOUNDS.z0 + BOUNDS.z1) / 2);
  solid(ground);
  const boxes = BOXES.map((box) => {
    const mesh = MeshBuilder.CreateBox(box.name, { width: box.x1 - box.x0, height: box.y1 - box.y0, depth: box.z1 - box.z0 }, scene);
    mesh.position.set((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, (box.z0 + box.z1) / 2);
    solid(mesh);
    return { box, mesh };
  });

  const hen = createHen(scene, START);
  const traffic: Traffic = createTraffic(createRng(seed));
  for (let t = -WARM_TICKS; t < 0; t++) traffic.step(t, signalAt(t).light, []);

  const events = createEventBus<WorldEvents>();
  const stamina = rested();
  const errands = startErrands();
  const chicks = createChicks(CHICK_SPOTS);
  const trail: Vec3[] = [];
  let [signal, dazed, safe, bumps, held, phase] = [signalAt(0), 0, 0, 0, false, "playing" as Phase];
  const floor = (x: number, z: number, pad: number, below: number) => groundAt(x, z, pad, below);

  function bump(tick: number, by: Vehicle, feet: Vec3) {
    hen.knock(knockback(by, feet));
    drop(errands, { ...feet, y: groundAt(feet.x, feet.z, 0, feet.y + 0.2) });
    scatter(chicks);
    [dazed, safe] = [DAZE_TICKS, SAFE_TICKS];
    bumps++;
    events.emit("bump", { tick, at: feet, by });
  }

  return {
    hen,
    boxes,
    ground,
    vehicles: traffic.vehicles,
    chicks,
    errands,
    stamina,
    get signal() {
      return signal;
    },
    get dazed() {
      return dazed;
    },
    get bumps() {
      return bumps;
    },
    get phase() {
      return phase;
    },
    events,
    step(tick, raw) {
      const input = clampInput(raw);
      signal = signalAt(tick);
      const pressed = input.flap && !held;
      held = input.flap;
      if (dazed > 0) dazed--;
      else hen.walk(input.x * WALK_SPEED, input.z * WALK_SPEED);
      if (flapStep(stamina, pressed && dazed === 0, hen.grounded)) {
        hen.rise(FLAP_RISE);
        events.emit("flap", { tick });
      } else if (!hen.grounded) {
        const vy = glide(hen.velocity.y, input.flap && dazed === 0);
        if (vy !== hen.velocity.y) hen.rise(vy);
      }
      physics.step();
      hen.observe(floor);

      const feet = hen.feet();
      const out = chicks.filter((c) => c.state !== "home");
      for (const v of traffic.step(tick, signal.light, [feet, ...out])) events.emit("honk", { vehicle: v });
      if (safe > 0) safe--;
      else {
        const by = bumpedBy(traffic.vehicles, feet, HEN_RADIUS);
        if (by) bump(tick, by, feet);
      }
      chicks.forEach((c, i) => {
        if (c.state === "home" || !bumpedBy(traffic.vehicles, c, 0.12)) return;
        scatter(chicks, i);
        events.emit("chickBumped", { chick: i });
      });

      recordTrail(trail, feet, TRAIL_POINTS);
      for (const e of chickStep(chicks, feet, trail, DT)) events.emit(e.type === "joined" ? "chickJoined" : "chickHome", { chick: e.chick });
      const done = dazed === 0 ? errandStep(errands, feet) : undefined; // dazed, she can't pick anything up
      if (done?.type === "delivered") events.emit("delivered", { index: done.index });
      else if (done) events.emit("pickedUp", { item: done.item });
      if (phase === "playing" && errandsDone(errands) && chicksHome(chicks)) {
        phase = "done";
        events.emit("done", { tick, bumps });
      }
    },
    dispose() {
      hen.dispose();
      for (const s of statics) s.dispose();
      ground.dispose();
      for (const { mesh } of boxes) mesh.dispose();
    },
  };
}
