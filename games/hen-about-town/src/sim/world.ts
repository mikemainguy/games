import { type Mesh, MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene } from "@babylonjs/core";
import { type EventBus, createEventBus, createRng } from "@g/core";
import { COLLISION_GROUPS, type FixedStepPhysics } from "@g/physics";
import { BUMP_SPEED, DAZE_TICKS, SAFE_TICKS, bumpedBy, knockback } from "./bump";
import { createChickRolls } from "./chickRolls";
import { type Chick, chickStep, chicksHome, createChicks, recordTrail, scatter, strand } from "./chicks";
import { type Errands, type Item, drop, errandStep, errandsDone, startErrands } from "./errands";
import { FLAP_RISE, type Stamina, flapStep, glide, rested } from "./flight";
import { type Hen, HEN_RADIUS, type Movement, WALK_SPEED, createHen } from "./hen";
import { type Input, clampInput } from "./input";
import { BOUNDS, BOXES, type Box, CHICK_SPOTS, START, type Vec3, groundAt, nearestSidewalk } from "./layout";
import { hopOff, nearEdge, sortContacts } from "./ride";
import { type Signal, signalAt } from "./signal";
import { LANES, type Traffic, type Vehicle, createTraffic } from "./traffic";
import { GETUP_TICKS } from "./tumble";
import { type ShapeOf, createVehicleBodies, velocityOf } from "./vehicleBodies";
import { SETTINGS } from "../settings";

export type Phase = "playing" | "done";

export interface WorldEvents {
  flap: { tick: number };
  bump: { tick: number; at: Vec3; by: Vehicle };
  honk: { vehicle: Vehicle };
  delivered: { index: number };
  pickedUp: { index: number; item: Item };
  chickJoined: { chick: number };
  chickHome: { chick: number };
  chickBumped: { chick: number };
  done: { tick: number; bumps: number };
}

export interface WorldOptions {
  seed: number;
  /** Each vehicle's collision shell, from its file; without one, it collides as its box. */
  vehicleShape?: ShapeOf;
  /** How Mabel moves: "physics" is the puck (`?physics`), dark till it's tuned. */
  movement?: Movement;
}

export interface World {
  readonly hen: Hen;
  /** The static boxes' meshes, in BOXES order, and the ground: the view dresses them. */
  readonly boxes: readonly { box: Box; mesh: Mesh }[];
  readonly ground: Mesh;
  readonly vehicles: readonly Vehicle[];
  /** The vehicle she's standing on, as of the last tick: it carries her. */
  readonly riding: Vehicle | undefined;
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

export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed, vehicleShape, movement }: WorldOptions): World {
  const statics: PhysicsAggregate[] = [];
  const solid = (mesh: Mesh) => {
    const aggregate = new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: SETTINGS.ground.friction, restitution: 0 }, scene);
    aggregate.shape.filterMembershipMask = COLLISION_GROUPS.terrain; // what a tumbling hen's parts land on
    statics.push(aggregate);
  };
  const ground = MeshBuilder.CreateBox("ground", { width: BOUNDS.x1 - BOUNDS.x0 + 20, height: 1, depth: BOUNDS.z1 - BOUNDS.z0 + 20 }, scene);
  ground.position.set((BOUNDS.x0 + BOUNDS.x1) / 2, -0.5, (BOUNDS.z0 + BOUNDS.z1) / 2);
  solid(ground);
  const boxes = BOXES.map((box) => {
    const mesh = MeshBuilder.CreateBox(box.name, { width: box.x1 - box.x0, height: box.y1 - box.y0, depth: box.z1 - box.z0 }, scene);
    mesh.position.set((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, (box.z0 + box.z1) / 2);
    solid(mesh);
    return { box, mesh };
  });

  const hen = createHen(scene, START, movement);
  const traffic: Traffic = createTraffic(createRng(seed));
  for (let t = -WARM_TICKS; t < 0; t++) traffic.step(t, signalAt(t).light, []);
  const bodies = createVehicleBodies(scene, vehicleShape);
  bodies.sync(traffic.vehicles);
  // What she's on; what she last stood on, if a vehicle (it never bumps her); hopping off one (no steering till
  // she lands); the way she last walked (how a tumble starts).
  let [riding, carriedBy, hopping, facing] = [undefined as Vehicle | undefined, undefined as Vehicle | undefined, false, 0];

  const events = createEventBus<WorldEvents>();
  const stamina = rested();
  const errands = startErrands(createRng(seed ^ 0x9e3779b9)); // its own stream: where items start doesn't shift the traffic
  const [chicks, rolls] = [createChicks(CHICK_SPOTS), createChickRolls(scene)];
  const trail: Vec3[] = [];
  let [signal, dazed, safe, bumps, held, phase] = [signalAt(0), 0, 0, 0, false, "playing" as Phase];

  function bump(tick: number, by: Vehicle, feet: Vec3) {
    hen.knock(knockback(by, feet));
    [riding, carriedBy] = [undefined, undefined];
    hen.startTumble(facing); // physics movement: she rolls till she's still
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
    get riding() {
      return riding;
    },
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
      if (input.x !== 0 || input.z !== 0) facing = Math.atan2(input.x, input.z);
      signal = signalAt(tick);
      const pressed = input.flap && !held;
      held = input.flap;
      if (dazed > 0) dazed--;
      else if (!hopping) hen.walk(input.x * WALK_SPEED, input.z * WALK_SPEED);
      if (flapStep(stamina, pressed && dazed === 0, hen.grounded)) {
        hen.rise(FLAP_RISE);
        events.emit("flap", { tick });
        strand(chicks); // the line stops: it can't follow her up
      } else if (!hen.grounded) {
        const vy = glide(hen.velocity.y, input.flap && dazed === 0);
        if (vy !== hen.velocity.y) hen.rise(vy);
      }
      // Traffic first, then the vehicles' bodies follow it through the physics step: she rides where they're drawn.
      const out = chicks.filter((c) => c.state !== "home");
      for (const v of traffic.step(tick, signal.light, riding ? out : [hen.feet(), ...out])) events.emit("honk", { vehicle: v });
      bodies.sync(traffic.vehicles);
      physics.step();
      const { under, hit } = sortContacts(hen.contacts, bodies.vehicleOf, hen.mesh.position.y, HEN_RADIUS, carriedBy);
      const tumbling = !!hen.tumble;
      hen.observe(groundAt, under && velocityOf(under)); // a tumble ends here, once she's lain still
      riding = hen.grounded ? under : undefined;
      if (hen.grounded) [carriedBy, hopping] = [under, false];

      if (hen.tumble) [dazed, safe] = [Math.max(dazed, 1), Math.max(safe, 1)]; // rolling, she's helpless (and unbumpable)
      else if (tumbling) [dazed, safe] = [GETUP_TICKS, SAFE_TICKS]; // up again: a moment to find her feet
      const feet = hen.feet();
      if (riding && nearEdge(feet.x, LANES[riding.lane]!.dir)) {
        hen.knock(hopOff(feet, nearestSidewalk(feet))); // off before the edge of town; the car she leaves can't bump her
        [riding, hopping] = [undefined, true];
        events.emit("flap", { tick });
      }
      if (safe > 0) safe--;
      else {
        // Hit by a moving vehicle's side (never landing on one), or caught on the road by one.
        const onRoad = !carriedBy && feet.y < groundAt(feet.x, feet.z, 0, feet.y + 0.2) + 0.3;
        const by = hit && hit.v > BUMP_SPEED ? hit : onRoad ? bumpedBy(traffic.vehicles, feet, HEN_RADIUS) : undefined;
        if (by) bump(tick, by, feet);
      }
      for (const i of rolls.step(chicks, traffic.vehicles)) events.emit("chickBumped", { chick: i }); // knocked rolling

      recordTrail(trail, feet, TRAIL_POINTS);
      for (const e of chickStep(chicks, feet, trail, 1 / 60, hen.grounded && dazed === 0)) events.emit(e.type === "joined" ? "chickJoined" : "chickHome", { chick: e.chick });
      const done = dazed === 0 ? errandStep(errands, feet) : undefined; // dazed, she can't pick anything up
      if (done?.type === "delivered") events.emit("delivered", { index: done.index });
      else if (done) events.emit("pickedUp", { index: done.index, item: done.item });
      if (phase === "playing" && errandsDone(errands) && chicksHome(chicks)) {
        phase = "done";
        events.emit("done", { tick, bumps });
      }
    },
    dispose() {
      hen.dispose();
      rolls.dispose();
      bodies.dispose();
      for (const s of statics) s.dispose();
      ground.dispose();
      for (const { mesh } of boxes) mesh.dispose();
    },
  };
}
