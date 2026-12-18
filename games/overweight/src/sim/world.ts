import type { Scene } from "@babylonjs/core";
import { type EventBus, createEventBus } from "@g/core";
import type { FixedStepPhysics } from "@g/physics";
import { type Elf, createElf } from "./elf";
import { type Input, clampInput } from "./input";
import type { Vec3 } from "./vec";
import { type Room, type RoomId, inBox } from "./room";
import { ROOMS, roomIndex } from "./rooms";
import { CLEARED_TICKS, SPLASH_TICKS, TICKS_PER_SECOND, WRAP_TICKS, secondsLeft, weighVerdict } from "./rules";

export type Phase = "playing" | "wrapped" | "splashed" | "cleared" | "won";

export interface WorldEvents {
  roomStarted: { index: number; id: RoomId };
  cleared: { id: RoomId; seconds: number };
  wrapped: { id: RoomId };
  splashed: { id: RoomId };
  rang: { verdict: "right" | "light" | "heavy" };
  pocketed: { id: RoomId };
  unlocked: { id: RoomId };
  won: { seconds: number; wraps: number };
}

export interface WorldOptions {
  seed: number;
  /** Start in this room (a test or a `?room=` switch); the first otherwise. */
  room?: RoomId;
}

export interface World {
  readonly room: Room;
  readonly elf: Elf;
  readonly index: number;
  readonly phase: Phase;
  /** Seconds left on this room's clock. */
  readonly secondsLeft: number;
  /** Seconds played in all, retries included. */
  readonly seconds: number;
  readonly wraps: number;
  /** The elf has this room's key in its pocket. */
  readonly hasKey: boolean;
  readonly events: EventBus<WorldEvents>;
  step(tick: number, input: Input): void;
  /** Starts the current room again (R): no wrap, the clock reset. */
  restartRoom(): void;
  dispose(): void;
}

/** Physics steps run as a room is built, so its beams and doors have settled before play starts. */
export const SETTLE_TICKS = 150;

/** The game: the rooms in turn, each with its clock, the elf in it, and what ends it. */
export function createWorld(scene: Scene, physics: FixedStepPhysics, { seed, room: first }: WorldOptions): World {
  const events = createEventBus<WorldEvents>();
  let index = roomIndex(first);
  let room!: Room;
  let elf!: Elf;
  let phase: Phase = "playing";
  let [roomTicks, phaseTicks, played, wraps] = [0, 0, 0, 0];
  let [ringing, hasKey] = [false, false];

  const build = () => {
    room = ROOMS[index]!.build(scene, seed + index);
    for (let i = 0; i < SETTLE_TICKS; i++) physics.step();
    elf = createElf(scene, room.spawn);
    [roomTicks, phaseTicks, phase, ringing, hasKey] = [0, 0, "playing", false, false];
    events.emit("roomStarted", { index, id: room.id });
  };
  const teardown = () => {
    elf.dispose();
    room.dispose();
  };
  const rebuild = () => {
    teardown();
    build();
  };
  const enter = (next: Phase) => [phase, phaseTicks] = [next, 0];
  build();

  const heaters = (): Vec3[] => room.loads.filter((l) => l.kind === "heater" && !l.gone).map((l) => l.node.position);
  // A key goes into the pocket as soon as it's picked up, and opens the lock once the elf gets to it.
  const keys = () => {
    const held = elf.holding;
    if (held?.kind === "key") {
      elf.release();
      held.pocket();
      hasKey = true;
      events.emit("pocketed", { id: room.id });
    }
    const lock = room.lock;
    const at = elf.mesh.position;
    if (hasKey && lock?.locked && Math.hypot(lock.at.x - at.x, lock.at.y - at.y, lock.at.z - at.z) <= lock.reach) {
      lock.unlock();
      events.emit("unlocked", { id: room.id });
    }
  };
  const ring = () => {
    const gauge = room.gauge!;
    const settled = Math.abs(gauge.beam.body.getAngularVelocity().z) < 0.1;
    const verdict = settled ? weighVerdict(gauge.beam.angle, gauge.target, gauge.band) : gauge.beam.angle > 0 ? "light" : "heavy";
    events.emit("rang", { verdict });
    if (verdict === "right") {
      enter("won");
      events.emit("won", { seconds: played / TICKS_PER_SECOND, wraps });
    }
  };

  return {
    get room() {
      return room;
    },
    get elf() {
      return elf;
    },
    get index() {
      return index;
    },
    get phase() {
      return phase;
    },
    get secondsLeft() {
      return secondsLeft(room.seconds, roomTicks);
    },
    get seconds() {
      return played / TICKS_PER_SECOND;
    },
    get wraps() {
      return wraps;
    },
    get hasKey() {
      return hasKey;
    },
    events,
    step(_tick, raw) {
      const input = phase === "playing" ? clampInput(raw) : { x: 0, z: 0, jump: false, grab: false };
      elf.act(input, room.loads);
      keys();
      physics.step();
      elf.observe();
      const dt = 1 / TICKS_PER_SECOND;
      for (const load of room.loads) load.update(dt, { heaters: heaters(), snow: room.snow, held: load === elf.holding });
      phaseTicks++;
      if (phase === "playing") {
        roomTicks++;
        played++;
        const at = elf.mesh.position;
        if (room.splash && inBox(room.splash, at)) {
          enter("splashed");
          events.emit("splashed", { id: room.id });
        } else if (inBox(room.exit, at)) {
          enter("cleared");
          events.emit("cleared", { id: room.id, seconds: roomTicks / TICKS_PER_SECOND });
        } else if (room.bell && inBox(room.bell, at)) {
          if (!ringing) ring();
          ringing = true;
        } else {
          ringing = false;
          if (secondsLeft(room.seconds, roomTicks) <= 0) {
            wraps++;
            enter("wrapped");
            events.emit("wrapped", { id: room.id });
          }
        }
        return;
      }
      if (phase === "wrapped" && phaseTicks >= WRAP_TICKS) rebuild();
      else if (phase === "splashed" && phaseTicks >= SPLASH_TICKS) rebuild();
      else if (phase === "cleared" && phaseTicks >= CLEARED_TICKS) {
        index = Math.min(index + 1, ROOMS.length - 1);
        rebuild();
      }
    },
    restartRoom() {
      if (phase === "won") return;
      rebuild();
    },
    dispose: teardown,
  };
}
