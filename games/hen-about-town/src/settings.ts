/**
 * Hen About Town's tuning: every value worth experimenting with, in one place. These are the game's real defaults:
 * what's committed here ships. In dev, saving this file reloads the page with the new values (Vite). Times are in
 * ticks (60 a second) unless they say otherwise; distances in metres, speeds in m/s, masses in kg. A level can change
 * any of them for its own day (`settings` in src/levels/).
 */
import { LEVEL, withOverrides } from "./levels";

const DEFAULTS = {
  /** Start-up switches. The URL wins for one run: `?debug`, `?touch`. */
  switches: {
    /** Exposes `scene`, `audio` and `world()` on `window`, for poking at the game from the console. */
    debug: false,
    /** The on-screen stick and Flap button, on any screen (src/view/touch.ts), until they're the default on touch screens. */
    touch: false,
  },

  /** Mabel's body: a sphere the view draws her over. */
  hen: {
    radius: 0.25,
    mass: 2,
    friction: 0.2,
    /** Top walking speed. */
    walkSpeed: 3.2,
    /** How fast her walking velocity can change per tick, on the ground and in the air. */
    groundAccel: 0.4,
    airAccel: 0.12,
  },

  flight: {
    /** Flaps before she must land and rest. */
    flaps: 3,
    /** A flap's upward speed: three lift her about 1.65 m. */
    flapRise: 3.3,
    /** Holding flap, she falls no faster than this. */
    glideFall: 2,
    /** On the ground, a spent flap comes back after this long. */
    refillTicks: 30,
  },

  /** A vehicle hitting her. */
  bump: {
    /** Her knock: along the vehicle's way, out to the side, and up. */
    knock: { along: 5, aside: 3, up: 4 },
    /** Dazed (no control) after a bump, then a while when nothing can bump her again. */
    dazeTicks: 50,
    safeTicks: 100,
    /** Slower than this, a vehicle only nudges. */
    minSpeed: 0.5,
  },

  /** A bump rolls her as a ball, her parts flopping, till she lies still (dec-8dwxyne). */
  tumble: {
    /** Her ball's rolling resistance: spin damped this much per second, and speed a quarter as much. */
    rollingDamping: 2,
    /** Her parts (wings, neck, head, legs, tail). */
    limbFriction: 0.8,
    limbDamping: { speed: 0.4, spin: 3 },
    /** Still: slower than this and turning slower than this, for `settleTicks` in a row, she gets up. */
    stillSpeed: 0.25,
    stillSpin: 0.8,
    settleTicks: 20,
    /** However she lands, she's up within `maxTicks`, never before `minTicks`; then dazed `getUpTicks` more. */
    minTicks: 30,
    maxTicks: 300,
    getUpTicks: 30,
    /** The view eases her bones back to her clips over this long (ms). */
    recoverMs: 450,
  },

  /** Hopping off a vehicle before it leaves town. */
  ride: {
    /** This far from the edge of town, she hops off. */
    hopEdge: 6,
    /** The hop: this fast up, and at most this fast across to the sidewalk. */
    hopUp: 4.5,
    hopAcross: 5,
  },

  chicks: {
    /** A lost chick joins her line when she comes this near, on its level and on her feet. */
    joinRadius: 1.4,
    /** Following, each keeps this far behind the one before, along her trail. */
    spacing: 0.55,
    /** Running for the sidewalk; and following, hurrying to keep up. */
    speed: 3.5,
    catchUp: 6,
    /** A vehicle hits a chick this near it. */
    hitRadius: 0.12,
    /**
     * Each chick is a physics body all the time (pri-zwekg6t): a ball that walks by pushes, as she does, so fences, the
     * gate and she stop it. `grip` is how much its walking velocity can change a tick (m/s), and it hops (`hop`, m/s up)
     * onto a curb or anything up to `step` m higher in front of it.
     */
    body: { grip: 0.25, hop: 1.9, step: 0.2 },
    /**
     * Left anywhere (where it was lost, where she flapped off, the sidewalk it ran to, home in the yard), a chick
     * potters about within `radius` m of that spot: walks to a spot picked at random (`speed`), rests `rest` seconds
     * (least, most), and picks another. Further than that from it, it heads back at `back`. Ticks before it gives up
     * on a spot it can't reach.
     */
    wander: { radius: 1.5, speed: 0.5, back: 1.5, rest: [0.8, 3.5] as [number, number], giveUpTicks: 60 * 4 },
    /**
     * Now and then, after a rest (`chance` of the times), a chick goes exploring (iss-gnhjze4): to a spot `distance` m
     * away (least, most) any way at all, at `speed`. Wherever it gets to, or is stopped (a fence, the shut gate, a
     * wall), or after `giveUpSeconds`, it settles and potters there. So chicks get anywhere in time, home ones out
     * of an open gate. A trip crosses a road only `cross` of the times one's in the way; a chick never settles in one.
     */
    trip: { chance: 0.15, distance: [3, 12] as [number, number], speed: 0.7, cross: 0.5, giveUpSeconds: 12 },
    /** Hit, a chick rolls as a ball: its size and weight, knock (times hers: along and aside, and up) and rolling resistance. */
    roll: { radius: 0.07, mass: 0.1, friction: 0.6, bounce: 0.3, knockAside: 2.6, knockUp: 0.6, damping: { spin: 3, speed: 1 } },
  },

  /**
   * The gate in her yard's fence (layout.ts YARD, gate.ts): a hinged panel, `size` m (width, height, thickness) and
   * `mass` kg, that swings only inward, up to `opens` degrees. Its hinge's `friction` (N·m) holds it wherever it's
   * pushed: she shoves it open easily, but a chick pushes too weakly to shift it. `damping` slows its swing.
   */
  gate: { size: { width: 1.44, height: 0.55, thick: 0.05 }, mass: 5, opens: 95, friction: 3, damping: 1 },

  /** Neighbours who wander (a level's `wander`): their body, how they stroll, and how near she stops them. */
  wander: {
    radius: 0.35,
    mass: 40,
    /** Walking speed (m/s), and how fast they get up to it (m/s a tick). */
    speed: 0.8,
    grip: 0.05,
    /** Seconds they rest between strolls, least and most; ticks before they give up on a spot they can't reach. */
    pause: [1.5, 5] as [number, number],
    giveUpTicks: 60 * 12,
    /** They stand still while she's this near (m). */
    stopFor: 3,
    /** Their beacon shows only within this distance (m) of where the camera looks: she has to look for them. */
    beaconWithin: 15,
  },

  /** The air everything moves through (the plugin's fluid medium): its density (kg/m³, Density.AIR) and the breeze (m/s). */
  air: { density: 1.225, wind: { x: 0.6, y: 0, z: 0.25 } },

  /** A feather in her beak (src/sim/feathers.ts, featherBodies.ts). */
  feather: {
    /** How much higher her flaps take her with it. */
    lift: 2,
    /** Its body: a thin flat box (m), its mass (kg), and its drag in the air: light and broad, so it drifts down. */
    size: { width: 0.07, thick: 0.012, length: 0.32 },
    mass: 0.002,
    drag: 1.6,
    /**
     * Come to rest on anything but grass, a gust blows it up and off the shortest way: forces, in its weights (up
     * must beat 1 to lift it), for this long.
     */
    gust: { up: 2, off: 1.5, seconds: 0.6 },
    /** Seconds after she's spent it before it can be picked up again. */
    wait: 3,
  },

  errands: {
    /** She hands an item over this near its neighbour, and picks one up this near it. */
    deliverRadius: 1.8,
    pickupRadius: 0.9,
    /**
     * An item with a shape (src/levels/itemShapes.json, the megaphone) is a Rapier body (pri-zwekg6t): its mass (kg),
     * how it slides and bounces, how fast its swinging and sliding die away; and where her beak is, from her feet
     * (m up, m ahead), the point the ball-and-socket joint holds its `Grab` to while she carries it, and how fast it
     * swings round when she sets off another way (radians a second; the sim's facing jumps); and her grip, soft
     * limits on the joint's turning: free `range` radians either way of dangling, then a spring of `stiffness` N·m/rad
     * with `damping` N·m·s/rad (SI, as in Havok).
     */
    body: { grip: { range: 0.05, stiffness: 0.5, damping: 0.1 }, mass: 0.4, friction: 0.6, bounce: 0.1, damping: { spin: 1.5, speed: 0.3 }, beak: { up: 0.43, ahead: 0.2, turnRate: 6 } },
  },

  traffic: {
    /** Each kind's size (the models are fitted to its length) and its share of the lane's speed limit. */
    kinds: {
      car: { length: 4.6, width: 1.9, height: 1.5, speed: 1 },
      truck: { length: 9, width: 2.5, height: 3.4, speed: 0.78 },
      tractor: { length: 4.4, width: 2.5, height: 3, speed: 0.4 },
    },
    /** Per road: speed limit, seconds between vehicles (least and most), and how many are trucks and tractors. */
    millRoad: { limit: 11, gap: [2.5, 7] as [number, number], trucks: 0.15, tractors: 0.08 },
    elmLane: { limit: 7, gap: [7, 16] as [number, number], trucks: 0, tractors: 0.15 },
    /** Braking for a light or the car ahead, hard for a hen in the road, and pulling away (m/s²). */
    brake: 4,
    hardBrake: 8,
    accel: 2.5,
    /** How far ahead a driver sees a hen in the lane, and the space kept to the car ahead. */
    sight: 20,
    keep: 2,
    /** How many drivers notice a hen or chick in the road. */
    attentive: 0.75,
    /** The vehicles' sides: friction against her. */
    friction: 0.6,
  },

  /** Mill Road's signal: seconds of each light, and of the all-red after yellow. */
  signal: { green: 14, yellow: 3, red: 9, clear: 2 },

  /** The town's ground and boxes. */
  ground: { friction: 0.5 },

  camera: {
    /** Behind her: the angle down from straight above (radians) and the distance. */
    beta: 1.12,
    radius: 5.5,
    /** How near and far the player can zoom it. */
    zoom: [2.2, 16] as [number, number],
    /**
     * When something big (a house, a hedge, a tree, a truck) is between it and her: it comes in, `margin` short of it;
     * if that's nearer than `closest`, it tilts up in `tiltSteps` to look over it (0: only zoom). Never nearer than
     * `nearest`. It moves in over `inMs` and eases back out over `outMs` once the way is clear.
     */
    sight: { margin: 0.3, closest: 1.6, nearest: 0.7, tiltSteps: 4, inMs: 60, outMs: 450 },
    /**
     * A hint, the first time someone she must find is where something goes: the camera glides over (outMs), holds
     * (holdMs) and glides back (backMs), looking from at least `radius` m away, tilted to `beta`. The day waits.
     */
    glance: { outMs: 1100, holdMs: 1800, backMs: 900, radius: 9, beta: 0.9 },
  },

  controls: {
    /** Keys and the left stick turn her this fast (radians a second). */
    turnRate: 3,
    /** Stick travel ignored round the centre. */
    deadZone: 0.12,
    /** The right stick turns the camera this fast (radians a second). */
    lookRate: { yaw: 2.6, pitch: 1.6 },
    /** A bump's rumble: strong and weak motors (0–1), and how long (ms). */
    bumpRumble: { strong: 0.9, weak: 0.5, ms: 260 },
    /**
     * The on-screen stick (`?touch`): pixels of thumb travel to a full push, and the share of it ignored round the
     * centre on each axis, so pushing up walks straight without drifting into a turn.
     */
    touch: { radius: 48, deadZone: 0.15 },
  },

  audio: {
    /** Engines are heard within this distance of her, at this height. */
    earshot: 45,
    engineHeight: 0.7,
    /** The engine voices playing at once, nearest first. */
    voices: 6,
    /** Each kind's engine: playback rate and volume (0–1). */
    engines: {
      car: { rate: 1, volume: 0.55 },
      truck: { rate: 0.78, volume: 0.9 },
      tractor: { rate: 0.62, volume: 0.8 },
    },
    /** An engine sounds driving above this speed, and idles below that one. */
    moveAbove: 1.2,
    stopBelow: 0.4,
    /** Her calm clucks: seconds between phrases (least and most), and volume. */
    cluckGap: [2, 5] as [number, number],
    cluckVolume: 1,
    /** Her angry squawking while she tumbles: volume, and its fade when she's up (seconds). */
    angryVolume: 0.5,
    angryFade: 1,
  },
};

export type Settings = typeof DEFAULTS;
/** The defaults, with the day being played's own changes on top. */
export const SETTINGS: Settings = withOverrides(DEFAULTS, LEVEL.settings);
