import { Quaternion } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import { EARSHOT, type EngineAudio, KIND_SOUND, type Voice, createEngineSounds, ownPitch } from "../src/audio/engineSounds";
import { MOVE_ABOVE, STOP_BELOW, drivingRate, loopMix, startEngine, stepEngine } from "../src/audio/engineState";
import { assignVoices } from "../src/audio/voices";
import type { Lane, Vehicle } from "../src/sim/traffic";

describe("an engine's sound, from its speed", () => {
  it("revs up pulling away, settles on the driving loop, and winds down to idle on stopping", () => {
    const e = startEngine(0);
    expect(loopMix(e)).toEqual({ idle: 1, driving: 0 });
    expect(stepEngine(e, MOVE_ABOVE * 0.9, 0.1)).toBeUndefined(); // creeping: still idling
    expect(stepEngine(e, MOVE_ABOVE + 0.1, 0.1)).toBe("accelerate");
    expect(loopMix(e)).toEqual({ idle: 1, driving: 0 }); // the rev starts over idle...
    stepEngine(e, 5, 0.5, { accelerate: 2, decelerate: 1 });
    expect(loopMix(e).idle).toBe(0); // ...which drops out under it
    stepEngine(e, 6, 1.2, { accelerate: 2, decelerate: 1 }); // 85% through: the driving loop coming in
    expect(loopMix(e).driving).toBeGreaterThan(0.3);
    expect(loopMix(e).driving).toBeLessThan(1);
    stepEngine(e, 6, 0.5, { accelerate: 2, decelerate: 1 });
    expect(e.shot).toBeUndefined();
    expect(loopMix(e)).toEqual({ idle: 0, driving: 1 });

    expect(stepEngine(e, STOP_BELOW + 0.1, 0.1)).toBeUndefined(); // slowing in a queue: still driving
    expect(stepEngine(e, 0, 0.1)).toBe("decelerate");
    stepEngine(e, 0, 0.4, { accelerate: 2, decelerate: 1 });
    expect(loopMix(e).driving).toBe(0);
    stepEngine(e, 0, 0.7, { accelerate: 2, decelerate: 1 });
    expect(loopMix(e)).toEqual({ idle: 1, driving: 0 });
  });

  it("starts traffic that spawns at speed on its driving loop, with no rev", () => {
    const e = startEngine(11);
    expect(e).toEqual({ moving: true });
    expect(stepEngine(e, 11, 0.1)).toBeUndefined();
  });

  it("raises the engine note with speed", () => {
    expect(drivingRate(0, 10)).toBeCloseTo(0.85);
    expect(drivingRate(10, 10)).toBeCloseTo(1.15);
    expect(drivingRate(30, 10)).toBeCloseTo(1.15);
    expect(drivingRate(1, 0)).toBeCloseTo(1.15);
  });
});

describe("handing out voices", () => {
  it("gives the nearest within range a voice each, and keeps a voice on its source while it's still near", () => {
    const c = (key: number, d: number) => ({ key, d2: d * d });
    expect(assignVoices([undefined, undefined], [c(1, 30), c(2, 5), c(3, 10), c(4, 100)], 50)).toEqual([2, 3]);
    expect(assignVoices([3, 2], [c(1, 4), c(2, 5), c(3, 10)], 50)).toEqual([1, 2]); // 3 now third: 1 takes its voice; 2 stays put
    expect(assignVoices([1, 2], [c(1, 60), c(2, 5)], 50)).toEqual([undefined, 2]); // 1 out of earshot
  });
});

/** A voice that remembers what it was last told. */
function fakeVoice() {
  const voice = {
    at: [0, 0, 0], mix: [0, 0, 0, 0], shots: [] as string[], hushes: 0, volume: -1,
    place: (x: number, y: number, z: number) => void (voice.at = [x, y, z]),
    loops: (a: number, b: number, c: number, d: number) => void (voice.mix = [a, b, c, d]),
    shot: (clip: string) => void voice.shots.push(clip),
    hush: () => void voice.hushes++,
    level: (v: number) => void (voice.volume = v),
  };
  return voice;
}

describe("the traffic's engines", () => {
  const lanes: Lane[] = [{ name: "test", z: 10, dir: 1, limit: 10, gap: [2, 4], trucks: 0, tractors: 0 }];
  const vehicle = (id: number, t: number, v: number, kind: Vehicle["kind"] = "car"): Vehicle => ({ id, lane: 0, kind, t, v, attentive: true, honked: false, paint: 0 });

  it("voices the nearest vehicles where they are, each kind at its own pitch and loudness, and silences the rest", () => {
    const voices = [fakeVoice(), fakeVoice()];
    const heard: number[][] = [];
    const audio: EngineAudio = { voices: voices as Voice[], lengths: { accelerate: 2, decelerate: 1 }, listen: (x, y, z) => void heard.push([x, y, z]) };
    const sounds = createEngineSounds(audio, lanes);
    const ear = { x: 0, y: 0.4, z: 0 };
    const traffic = [vehicle(1, 5, 0, "truck"), vehicle(2, -3, 10), vehicle(3, 60, 10)];
    sounds.update(traffic, ear, Quaternion.Identity(), 1 / 60);
    expect(heard).toEqual([[0, 0.4, 0]]);
    expect(voices[0]!.at).toEqual([-3, 0.7, 10]); // car 2, nearest
    expect(voices[1]!.at).toEqual([5, 0.7, 10]); // the truck
    expect(voices[1]!.volume).toBe(KIND_SOUND.truck.volume);
    expect(voices[1]!.mix.slice(0, 2)).toEqual([1, 0]); // the truck is stopped: idling
    expect(voices[1]!.mix[2]).toBeCloseTo(KIND_SOUND.truck.rate * ownPitch(1));
    expect(voices[0]!.mix.slice(0, 2)).toEqual([0, 1]); // car 2 drives

    traffic[0]!.v = 6; // the truck pulls away
    sounds.update(traffic, ear, Quaternion.Identity(), 1 / 60);
    expect(voices[1]!.shots).toEqual(["accelerate"]);

    sounds.update([vehicle(3, 60, 10)], ear, Quaternion.Identity(), 1 / 60); // both gone; car 3 is past earshot
    expect(60 > EARSHOT).toBe(true);
    expect(voices.map((v) => v.volume)).toEqual([0, 0]);
    expect(voices.map((v) => v.hushes)).toEqual([1, 1]);
  });

  it("gives every vehicle its own slightly different pitch", () => {
    const pitches = [1, 2, 3, 4, 5].map(ownPitch);
    expect(new Set(pitches).size).toBe(5);
    for (const p of pitches) expect(Math.abs(p - 1)).toBeLessThanOrEqual(0.06);
  });
});
