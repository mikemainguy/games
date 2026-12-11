import { describe, expect, it, vi } from "vitest";
import { createEventBus } from "../src";

interface GameEvents {
  scored: { points: number };
  gameOver: undefined;
}

describe("createEventBus", () => {
  it("delivers payloads to handlers of that type, in subscription order", () => {
    const bus = createEventBus<GameEvents>();
    const calls: string[] = [];
    bus.on("scored", ({ points }) => calls.push(`first ${points}`));
    bus.on("scored", ({ points }) => calls.push(`second ${points}`));
    bus.on("gameOver", () => calls.push("over"));
    bus.emit("scored", { points: 10 });
    expect(calls).toEqual(["first 10", "second 10"]);
  });

  it("does nothing when a type has no handlers", () => {
    expect(() => createEventBus<GameEvents>().emit("gameOver", undefined)).not.toThrow();
  });

  it("stops delivering after unsubscribe, and unsubscribing twice is harmless", () => {
    const bus = createEventBus<GameEvents>();
    const handler = vi.fn();
    const off = bus.on("gameOver", handler);
    off();
    off();
    bus.emit("gameOver", undefined);
    expect(handler).not.toHaveBeenCalled();
  });

  it("applies subscription changes made during an emit from the next emit", () => {
    const bus = createEventBus<GameEvents>();
    const late = vi.fn();
    const offSelf = bus.on("scored", () => {
      offSelf();
      bus.on("scored", late);
    });
    const second = vi.fn();
    bus.on("scored", second);

    bus.emit("scored", { points: 1 });
    expect(second).toHaveBeenCalledTimes(1);
    expect(late).not.toHaveBeenCalled();

    bus.emit("scored", { points: 2 });
    expect(late).toHaveBeenCalledWith({ points: 2 });
  });
});
