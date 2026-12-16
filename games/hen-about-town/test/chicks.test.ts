import { MeshBuilder, PhysicsAggregate, PhysicsShapeType, type Scene, StandardMaterial } from "@babylonjs/core";
import { type Rng, createRng } from "@g/core";
import { COLLISION_GROUPS } from "@g/physics";
import { createHeadlessScene } from "@g/testing";
import { describe, expect, it } from "vitest";
import { knockback } from "../src/sim/bump";
import { type ChickBodies, createChickBodies } from "../src/sim/chickBodies";
import { CATCH_UP, type Chick, SPACING, TRIP, WANDER, chickStep, createChicks, crossesRoad, homeSpot, recordTrail, scatter, strand, tripSpot } from "../src/sim/chicks";
import { createGate } from "../src/sim/gate";
import { createHen } from "../src/sim/hen";
import { BOXES, type Box, MILL_ROAD, distance2, inYard } from "../src/sim/layout";
import { LANES, type Vehicle } from "../src/sim/traffic";
import { createChickModels } from "../src/view/chickModels";
import type { Looks } from "../src/view/looks";

const LANE = LANES[0]!;
/** A car driving east at 10 m/s, its front just past x = 0. */
const car = (): Vehicle => ({ id: 0, lane: 0, kind: "car", t: -2.2, v: 10, attentive: true, honked: false, paint: 0 });
const boxNamed = (prefix: string) => BOXES.filter((b) => b.name.startsWith(prefix));

/** The ground, and some of the town's boxes, as the world makes them. */
function groundOn(scene: Scene, boxes: readonly Box[] = []) {
  const solid = (name: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    mesh.position.set(x, y, z);
    new PhysicsAggregate(mesh, PhysicsShapeType.BOX, { mass: 0, friction: 0.8 }, scene).shape.filterMembershipMask = COLLISION_GROUPS.terrain;
  };
  solid("ground", 200, 1, 200, 0, -0.5, 0);
  for (const b of boxes) solid(b.name, b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0, (b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2);
}

/** Runs the chicks' bodies and rules for `ticks`, her far away (`steer`, if given, sets where they go instead). */
function run(physics: { step(): void }, bodies: ChickBodies, chicks: Chick[], ticks: number, rng?: Rng, steer?: (c: Chick, i: number) => void) {
  for (let t = 0; t < ticks; t++) {
    if (steer) chicks.forEach(steer);
    bodies.before(chicks);
    physics.step();
    bodies.after(chicks, []);
    if (!steer) chickStep(chicks, { x: 100, y: 0, z: 100 }, [], 1 / 60, true, rng);
  }
}

describe("the chicks' line", () => {
  it("stops when she flaps: off the road they wait where they are, on it they run for the sidewalk", () => {
    const chicks = createChicks([{ x: 0, y: 0, z: -10 }, { x: 0, y: 0, z: LANE.z }, { x: 5, y: 0, z: -10 }]);
    for (const c of chicks.slice(0, 2)) c.state = "following";
    chicks[0]!.x = 1; // walked a little since it joined
    strand(chicks);
    expect(chicks.map((c) => c.state)).toEqual(["lost", "scattered", "lost"]);
    expect(chicks[0]!.left).toMatchObject({ x: 1, z: -10 }); // it stays near where she left it
    expect(chicks[1]!.left.z).toBeLessThan(MILL_ROAD.z0); // the sidewalk it ran to
  });

  it("joins her only while she's on her feet, and then walks her trail", () => {
    const chicks = createChicks([{ x: 0, y: 0, z: 0 }]);
    expect(chickStep(chicks, { x: 0.5, y: 0.3, z: 0 }, [], 1 / 60, false)).toEqual([]);
    expect(chickStep(chicks, { x: 0.5, y: 0, z: 0 }, [], 1 / 60, true)).toEqual([{ type: "joined", chick: 0 }]);
    expect(chicks[0]).toMatchObject({ state: "following", speed: CATCH_UP });
  });

  it("is home once it's in her yard; one that gets out is lost again, where it is", () => {
    const chicks = createChicks([{ x: -10, y: 0, z: -18.5 }]);
    const c = chicks[0]!;
    c.state = "following";
    expect(chickStep(chicks, { x: -10, y: 0, z: -21 }, [], 1 / 60)).toEqual([]); // still outside the gate
    c.z = -19.4;
    expect(chickStep(chicks, { x: -10, y: 0, z: -21 }, [], 1 / 60)).toEqual([{ type: "home", chick: 0 }]);
    expect(c.left).toEqual(homeSpot(0)); // off to its spot by the coop door
    expect(inYard(homeSpot(2))).toBe(true);
    c.z = -18.6;
    expect(chickStep(chicks, { x: 0, y: 0, z: 0 }, [], 1 / 60)).toEqual([{ type: "strayed", chick: 0 }]);
    expect(c).toMatchObject({ state: "lost", left: { x: -10, z: -18.6 } });
  });
});

describe("a chick's body", () => {
  it("follows her trail in a line once it's joined", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    groundOn(scene);
    const chicks = createChicks([{ x: 1, y: 0, z: 0 }, { x: 1.2, y: 0, z: 0.2 }, { x: 30, y: 0, z: 0 }]);
    const bodies = createChickBodies(scene, chicks);
    const trail: { x: number; y: number; z: number }[] = [];
    const tick = (feet: { x: number; y: number; z: number }) => {
      recordTrail(trail, feet, 40);
      bodies.before(chicks);
      physics.step();
      bodies.after(chicks, []);
      return chickStep(chicks, feet, trail, 1 / 60, true, createRng(1));
    };
    expect(tick({ x: 0, y: 0, z: 0 })).toEqual([{ type: "joined", chick: 0 }, { type: "joined", chick: 1 }]);
    for (let z = 0; z <= 5; z += 0.05) tick({ x: 0, y: 0, z }); // she walks north at 3 m/s
    for (let i = 0; i < 90; i++) tick({ x: 0, y: 0, z: 5 });
    expect(Math.abs(chicks[0]!.z - (5 - SPACING))).toBeLessThan(0.15); // its body lags a little
    expect(Math.abs(chicks[1]!.z - (5 - SPACING * 2))).toBeLessThan(0.15);
    expect(Math.abs(chicks[0]!.x)).toBeLessThan(0.1); // on her trail
    expect(chicks[2]!.state).toBe("lost");
    bodies.dispose();
    dispose();
  });

  it("scattered, runs to the sidewalk and waits near it for her", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    groundOn(scene, boxNamed("Mill Road"));
    const chicks = createChicks([{ x: 0, y: 0, z: -1 }]);
    const bodies = createChickBodies(scene, chicks);
    chickStep(chicks, { x: 0, y: 0, z: -1.5 }, [], 1 / 60); // it joins her
    scatter(chicks); // and she's bumped
    expect(chicks[0]).toMatchObject({ state: "scattered", left: { z: MILL_ROAD.z0 - 0.3 } });
    run(physics, bodies, chicks, 400, createRng(2));
    const c = chicks[0]!;
    expect(c.state).toBe("scattered");
    expect(distance2(c, c.left)).toBeLessThan(WANDER.radius + 0.2);
    expect(c.z).toBeLessThan(MILL_ROAD.z0); // off the road
    expect(chickStep(chicks, { x: c.x, y: c.y, z: c.z }, [], 1 / 60)).toEqual([{ type: "joined", chick: 0 }]);
    bodies.dispose();
    dispose();
  });

  it("potters about near where it was left between trips, and trip by trip gets well away", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    groundOn(scene);
    const start = { x: 20, y: 0, z: -15 };
    const chicks = createChicks([start]);
    const bodies = createChickBodies(scene, chicks);
    const rng = createRng(7);
    let [furthest, went, last, trips, strays] = [0, 0, { x: 20, z: -15 }, 0, 0];
    for (let t = 0; t < 60 * 120; t++) {
      const was = chicks[0]!.trip;
      run(physics, bodies, chicks, 1, rng);
      const c = chicks[0]!;
      if (c.trip && !was) trips++;
      if (!c.trip && distance2(c, c.left) > WANDER.radius + 0.7) strays++; // pottering, it keeps near
      furthest = Math.max(furthest, distance2(c, start));
      went += distance2(c, last);
      last = { x: c.x, z: c.z };
    }
    expect(trips).toBeGreaterThan(2);
    expect(strays).toBe(0);
    expect(furthest).toBeGreaterThan(TRIP.distance[0]); // it got away
    expect(went).toBeGreaterThan(10);
    expect(chicks[0]!.y).toBeCloseTo(0, 1); // on its feet
    bodies.dispose();
    dispose();
  });

  it.each([
    ["shut", true, 5],
    ["open", false, 2], // on this seed one gets out in 40 s (from 5 s to 12 min, by seed)
  ] as const)("home in her yard with the gate %s: exploring chicks get out only through an open gateway", async (_, shut, minutes) => {
    const { scene, physics, dispose } = await createHeadlessScene();
    groundOn(scene, boxNamed("yard fence"));
    const gate = shut ? createGate(scene) : undefined; // no gate at all: the gateway's open
    const chicks = createChicks([0, 1, 2].map(homeSpot));
    for (const c of chicks) c.state = "home";
    const bodies = createChickBodies(scene, chicks);
    const rng = createRng(3);
    let strayed = 0;
    for (let t = 0; t < 60 * 60 * minutes; t++) {
      bodies.before(chicks);
      physics.step();
      bodies.after(chicks, []);
      strayed += chickStep(chicks, { x: 100, y: 0, z: 100 }, [], 1 / 60, true, rng).filter((e) => e.type === "strayed").length;
    }
    if (shut) expect(strayed).toBe(0);
    else expect(strayed).toBeGreaterThan(0); // left open, they find their way out
    gate?.dispose();
    bodies.dispose();
    dispose();
  });

  it("stopped on a trip in the road, settles on the sidewalk instead", () => {
    const chicks = createChicks([{ x: 0, y: 0, z: 1 }]); // in Mill Road
    Object.assign(chicks[0]!, { trip: true, to: { x: 0, y: 0, z: 12 }, walked: TRIP.giveUpSeconds * 60 });
    chickStep(chicks, { x: 100, y: 0, z: 100 }, [], 1 / 60, true, createRng(1));
    expect(chicks[0]!.trip).toBe(false);
    expect(chicks[0]!.left.z).toBeGreaterThan(MILL_ROAD.z1); // the nearest sidewalk
  });

  it("a trip crosses a road only now and then, and never ends in one", () => {
    const rng = createRng(11);
    const from = { x: 0, y: 0.1, z: MILL_ROAD.z1 + 1 }; // on the sidewalk north of Mill Road
    const spots = Array.from({ length: 400 }, () => tripSpot(rng, from)).filter((s) => s !== undefined);
    const crossing = spots.filter((s) => crossesRoad(from, s)).length / spots.length;
    expect(crossing).toBeGreaterThan(0.02); // about one in twenty, right by the road
    expect(crossing).toBeLessThan(0.08); // without the rule, about twice as many
    expect(spots.every((s) => s.z < MILL_ROAD.z0 - 0.8 || s.z > MILL_ROAD.z1 + 0.8)).toBe(true);
  });

  it.each([
    ["outside, at the gate and the fence beside it", [{ x: -10, y: 0, z: -18.6 }, { x: -13, y: 0, z: -18.6 }], -22, false],
    ["inside, at the gate", [{ x: -10, y: 0, z: -19.4 }, { x: -9.7, y: 0, z: -19.4 }], -15, true],
  ] as const)("can't get through her yard's fence, nor push the shut gate open, from %s", async (_, spots, toZ, inside) => {
    const { scene, physics, dispose } = await createHeadlessScene();
    groundOn(scene, boxNamed("yard fence"));
    const gate = createGate(scene);
    const chicks = createChicks(spots);
    const bodies = createChickBodies(scene, chicks);
    // They run at it as hard as a follower hurries, for 4 s.
    run(physics, bodies, chicks, 240, undefined, (c) => Object.assign(c, { to: { x: c.x, y: 0, z: toZ }, speed: CATCH_UP }));
    expect(chicks.map((c) => inYard(c))).toEqual(chicks.map(() => inside));
    expect(Math.abs(gate.angle)).toBeLessThan(0.05);
    bodies.dispose();
    gate.dispose();
    dispose();
  });

  it("hops up onto a curb", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const [walk] = boxNamed("Mill Road south walk");
    groundOn(scene, [walk!]);
    const chicks = createChicks([{ x: 0, y: 0, z: walk!.z0 - 0.6 }]);
    const bodies = createChickBodies(scene, chicks);
    run(physics, bodies, chicks, 120, undefined, (c) => Object.assign(c, { to: { x: 0, y: walk!.y1, z: walk!.z0 + 0.8 }, speed: 1.5 }));
    expect(chicks[0]!.z).toBeGreaterThan(walk!.z0 + 0.5);
    expect(chicks[0]!.y).toBeCloseTo(walk!.y1, 1);
    bodies.dispose();
    dispose();
  });

  it("is shoved aside by her", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    groundOn(scene);
    const chicks = createChicks([{ x: 0, y: 0, z: 0 }]);
    const bodies = createChickBodies(scene, chicks);
    const hen = createHen(scene, { x: 0.05, y: 0, z: -2 });
    for (let t = 0; t < 90; t++) {
      hen.walk(0, 3);
      bodies.before(chicks);
      physics.step();
      hen.observe();
      bodies.after(chicks, []);
    }
    expect(hen.feet().z).toBeGreaterThan(1); // she walked on through
    expect(distance2(chicks[0]!, { x: 0, z: 0 })).toBeGreaterThan(0.2); // and it was pushed out of her way
    hen.dispose();
    bodies.dispose();
    dispose();
  });
});

describe("a chick hit by a vehicle", () => {
  it("rolls as a ball, much further than she does, then stands up and runs for the sidewalk", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    groundOn(scene, boxNamed("Mill Road"));
    const at = { x: 0, y: 0, z: LANE.z };

    const hen = createHen(scene, at);
    hen.startTumble(0);
    hen.knock(knockback(car(), at));
    let ticks = 0;
    while (hen.tumble && ticks++ < 1000) {
      physics.step();
      hen.observe();
    }
    const henWent = Math.hypot(hen.feet().x - at.x, hen.feet().z - at.z);
    hen.dispose();

    const chicks = createChicks([at]);
    const bodies = createChickBodies(scene, chicks);
    physics.step();
    expect(bodies.after(chicks, [car()])).toEqual([0]);
    expect(chicks[0]!.state).toBe("rolling");
    expect(chickStep(chicks, at, [], 1 / 60)).toEqual([]); // the physics has it, not the line
    expect(bodies.after(chicks, [car()])).toEqual([]); // rolling, it can't be hit again
    let turned = false;
    for (ticks = 0; chicks[0]!.state === "rolling" && ticks < 1000; ticks++) {
      bodies.before(chicks);
      physics.step();
      bodies.after(chicks, []);
      turned ||= Math.abs(chicks[0]!.turn?.[3] ?? 1) < 0.9;
    }
    const chickWent = Math.hypot(chicks[0]!.x - at.x, chicks[0]!.z - at.z);
    expect(turned).toBe(true);
    expect(chickWent).toBeGreaterThan(henWent * 1.5);
    expect(chicks[0]).toMatchObject({ state: "scattered", turn: undefined });

    run(physics, bodies, chicks, 300, createRng(3));
    const c = chicks[0]!;
    expect(c.z < MILL_ROAD.z0 || c.z > MILL_ROAD.z1).toBe(true); // off the road
    expect(c.y).toBeCloseTo(0.1, 1); // up on the sidewalk
    bodies.dispose();
    dispose();
  });

  it("is drawn turned as its ball, its middle on the ball's centre, and upright again after", async () => {
    const { scene, dispose } = await createHeadlessScene();
    const models = createChickModels(scene, { paint: (name: string) => new StandardMaterial(name, scene) } as unknown as Looks, 1);
    const [chick] = createChicks([{ x: 1, y: 0, z: 2 }]);
    models.update([{ ...chick!, state: "rolling", turn: [1, 0, 0, 0] }], 16); // upside down
    const node = scene.getTransformNodeByName("chick 0")!;
    expect(node.position.y).toBeCloseTo(0.07 + 0.065);
    models.update([{ ...chick!, state: "scattered" }], 16);
    expect(node.rotationQuaternion).toBeNull();
    expect(node.position.y).toBeCloseTo(0);
    models.dispose();
    dispose();
  });
});
