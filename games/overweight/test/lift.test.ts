import { createHeadlessScene, runTicks } from "@g/testing";
import { describe, expect, it } from "vitest";
import { createElf } from "../src/sim/elf";
import { LIFT, liftRoom } from "../src/sim/rooms/lift";

/** The Chimney Lift with an elf on the deck, the light crates thrown off and `bucket` (kg) in the bucket. */
async function ride(bucket: number[]) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const room = liftRoom(scene, 1);
  runTicks(200, () => physics.step());
  const deck = room.sliders[0]!;
  const pan = room.sliders[1]!.mesh;
  const settled = { deck: deck.travel, bucketY: pan.position.y, gap: pan.position.x + 0.45 - (deck.mesh.position.x - 1.5) };
  const elf = createElf(scene, { x: 1.2, y: LIFT.deckTop, z: 1.5 });
  let [inBucket, off] = [0, 0];
  for (const load of room.loads) {
    const into = bucket.includes(load.mass);
    const i = into ? inBucket++ : off++;
    if (into) load.node.position.set(pan.position.x, pan.position.y + 0.3 + i * 0.5, pan.position.z - 0.3 + i * 0.6);
    else load.node.position.set(-4 + i, 0.3, -2);
    load.body.disablePreStep = false;
  }
  physics.step();
  for (const load of room.loads) load.body.disablePreStep = true;
  runTicks(300, () => physics.step());
  const risen = deck.travel;
  elf.dispose();
  room.dispose();
  dispose();
  return { settled, risen };
}

describe("the Chimney Lift's mechanism", () => {
  it("rests with the crate-laden deck down and the bucket up beside it, a crack apart", async () => {
    const { settled } = await ride([19, 14]);
    expect(settled.deck).toBeLessThan(0.05);
    expect(settled.bucketY).toBeGreaterThan(LIFT.deckTop);
    expect(settled.gap).toBeLessThan(0.3);
  });

  it("won't lift an elf on 19 + 10 kg, but does on the two heaviest, 19 + 14", async () => {
    expect((await ride([19, 10])).risen).toBeLessThan(0.05);
    expect((await ride([19, 14])).risen).toBeGreaterThan(1.3);
  });
});

/** The key's height once its bucket holds `kgs` (crates moved straight in), and the lock, before and after. */
async function keyWith(kgs: number[]) {
  const { scene, physics, dispose } = await createHeadlessScene();
  const room = liftRoom(scene, 1);
  runTicks(200, () => physics.step());
  const bucket = room.sliders[2]!.mesh.position;
  const key = room.loads.find((l) => l.kind === "key")!;
  const up = key.node.position.y;
  let i = 0;
  for (const l of room.loads) {
    if (!kgs.includes(l.mass)) continue;
    l.node.position.set(bucket.x - 0.3 + (i % 2) * 0.6, bucket.y + 0.35 + Math.floor(i / 2) * 0.5, bucket.z);
    l.body.disablePreStep = false;
    i++;
  }
  physics.step();
  for (const l of room.loads) l.body.disablePreStep = true;
  runTicks(600, () => physics.step());
  const result = { up, now: key.node.position.y };
  room.dispose();
  dispose();
  return result;
}

describe("the Chimney Lift's key", () => {
  it("stays out of reach, even from a jump, with 17 or 19 kg in its bucket", async () => {
    for (const kgs of [[], [10, 7], [19]]) expect((await keyWith(kgs)).now).toBeGreaterThan(2.6);
  });

  it("comes down within reach with 21 kg: the three light crates, or 14 + 7", async () => {
    for (const kgs of [[10, 7, 4], [14, 7]]) expect((await keyWith(kgs)).now).toBeLessThan(1.5);
  });

  it("locks the hatch until it's unlocked", async () => {
    const { scene, physics, dispose } = await createHeadlessScene();
    const room = liftRoom(scene, 1);
    expect(room.lock?.locked).toBe(true);
    room.lock!.unlock();
    room.lock!.unlock(); // again: nothing more happens
    expect(room.lock?.locked).toBe(false);
    room.dispose();
    dispose();
    void physics;
  });
});
