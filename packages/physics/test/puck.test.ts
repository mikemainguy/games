import { MeshBuilder, NullEngine, PhysicsAggregate, type PhysicsBody, PhysicsShapeType, Quaternion, Scene } from "@babylonjs/core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ROLLING_DAMPING, type Rapier, type Touch, createPuck, enablePhysics, footingOf, initPhysics, pushFor, steer, underfoot } from "../src";

let rapier: Rapier;
const engines: NullEngine[] = [];
beforeAll(async () => {
  rapier = await initPhysics();
});
afterEach(() => {
  for (const engine of engines.splice(0)) engine.dispose();
});

describe("the puck's rules", () => {
  it("steers by no more than its grip, relative to what's underfoot", () => {
    expect(steer({ x: 0, z: 0 }, { x: 3, z: 4 }, 10)).toEqual({ x: 3, z: 4 });
    expect(steer({ x: 0, z: 0 }, { x: 3, z: 4 }, 1)).toEqual({ x: 0.6, z: 0.8 });
    const still = { x: 0, y: 0, z: 0 };
    expect(pushFor(still, still, { x: 3, z: 0 }, 0.4)).toEqual({ x: 0.4, z: 0 });
    expect(pushFor({ x: 8, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, { x: 0, z: 0 }, 0.4)).toEqual({ x: 0, z: 0 }); // keeping up with a car
    expect(underfoot(0, 0.25, 0.25)).toBe(true);
    expect(underfoot(0.25, 0.25, 0.25)).toBe(false);
    expect(footingOf([{ body: "wall", point: { x: 0.25, y: 0.25, z: 0 } }, { body: "car", point: still }], 0.25, 0.25)).toBe("car");
    expect(footingOf([{ body: "wall", point: { x: 0.25, y: 0.25, z: 0 } }], 0.25, 0.25)).toBeUndefined();
  });
});

describe("createPuck", () => {
  function setup(rollingDamping?: number) {
    const engine = new NullEngine();
    engines.push(engine);
    const scene = new Scene(engine);
    const physics = enablePhysics(scene, rapier, { stepMs: 1000 / 60 });
    const ground = MeshBuilder.CreateBox("ground", { width: 100, height: 1, depth: 100 }, scene);
    ground.position.y = -0.5;
    const floor = new PhysicsAggregate(ground, PhysicsShapeType.BOX, { mass: 0 }, scene).body;
    const ball = MeshBuilder.CreateSphere("puck", { diameter: 0.5 }, scene);
    ball.position.y = 0.25;
    ball.rotationQuaternion = Quaternion.Identity();
    const body = new PhysicsAggregate(ball, PhysicsShapeType.SPHERE, { mass: 2, friction: 0.6 }, scene).body;
    const puck = createPuck(body, { mass: 2, radius: 0.25, grip: 0.3, airGrip: 0.05, rollingDamping });
    // Standing on the floor: its contact under the centre.
    const contacts = (): Touch<PhysicsBody>[] => (ball.position.y < 0.3 ? [{ body: floor, point: { x: ball.position.x, y: 0, z: ball.position.z } }] : []);
    const tick = (n: number, before = () => {}) => {
      for (let i = 0; i < n; i++) {
        before();
        physics.step();
        puck.observe(contacts(), ball.position.y);
      }
    };
    return { ball, body, puck, tick };
  }

  it("walks by impulses without rolling, jumps, and is knocked", () => {
    const { ball, body, puck, tick } = setup();
    tick(5);
    expect(puck.grounded).toBe(true);
    tick(40, () => puck.walk(3, 0));
    expect(puck.velocity.x).toBeCloseTo(3, 1);
    expect(body.getAngularVelocity().length()).toBeLessThan(1e-6); // slides, never rolls
    expect(puck.ground).toEqual({ x: 0, y: 0, z: 0 });
    puck.rise(3);
    expect(puck.grounded).toBe(false);
    tick(5);
    expect(ball.position.y).toBeGreaterThan(0.3);
    const airborne = puck.velocity.x;
    puck.walk(-3, 0); // in the air its grip is small
    expect(airborne - puck.velocity.x).toBeCloseTo(0.05);
    puck.rise(-1); // a cap on a fall: still in the air
    expect(puck.velocity.y).toBe(-1);
    puck.rise(-1); // already so: no impulse
    puck.knock({ x: 0, y: 2, z: -4 });
    expect(puck.velocity).toEqual({ x: 0, y: 2, z: -4 });
    expect(puck.ground).toEqual({ x: 0, y: 0, z: 0 });
  });

  it("frees to roll as a ball, then locks upright again", () => {
    const { body, ball, puck, tick } = setup();
    tick(5);
    puck.knock({ x: 4, y: 0, z: 0 });
    puck.free();
    expect(body.getAngularVelocity().z).toBeCloseTo(-4 / 0.25); // rolling along +x
    expect(body.getAngularDamping()).toBe(ROLLING_DAMPING);
    tick(20);
    expect(body.getAngularVelocity().length()).toBeGreaterThan(1);
    expect(Math.abs(ball.rotationQuaternion!.w)).toBeLessThan(0.999); // it turned
    puck.lock();
    tick(2);
    expect(Math.abs(ball.rotationQuaternion!.w)).toBeCloseTo(1, 5); // upright again
    tick(10, () => puck.walk(1, 0));
    expect(body.getAngularVelocity().length()).toBeLessThan(1e-6);
  });

  it("rolls with the resistance it's given", () => {
    const { body, puck } = setup(5);
    puck.free();
    expect(body.getAngularDamping()).toBe(5);
    expect(body.getLinearDamping()).toBe(5 / 4);
  });
});
