import { describe, expect, it, vi } from "vitest";
import { createStateMachine, type Transitions } from "../src";

type Phase = "menu" | "playing" | "over";
type PhaseEvent = "start" | "die" | "restart";

const transitions: Transitions<Phase, PhaseEvent> = {
  menu: { start: "playing" },
  playing: { die: "over" },
  over: { restart: "playing" },
};

describe("createStateMachine", () => {
  it("starts in the initial state", () => {
    expect(createStateMachine({ initial: "menu", transitions }).state).toBe("menu");
  });

  it("follows listed transitions and reports each one", () => {
    const onTransition = vi.fn();
    const machine = createStateMachine({ initial: "menu", transitions, onTransition });
    expect(machine.send("start")).toBe(true);
    expect(machine.send("die")).toBe(true);
    expect(machine.send("restart")).toBe(true);
    expect(machine.state).toBe("playing");
    expect(onTransition.mock.calls.map(([t]) => t)).toEqual([
      { from: "menu", to: "playing", event: "start" },
      { from: "playing", to: "over", event: "die" },
      { from: "over", to: "playing", event: "restart" },
    ]);
  });

  it("ignores events the current state does not list", () => {
    const onTransition = vi.fn();
    const machine = createStateMachine({ initial: "menu", transitions, onTransition });
    expect(machine.can("die")).toBe(false);
    expect(machine.send("die")).toBe(false);
    expect(machine.state).toBe("menu");
    expect(onTransition).not.toHaveBeenCalled();
  });

  it("can() reports whether an event would transition", () => {
    const machine = createStateMachine({ initial: "menu", transitions });
    expect(machine.can("start")).toBe(true);
  });

  it("works without an onTransition callback", () => {
    const machine = createStateMachine({ initial: "menu", transitions });
    expect(machine.send("start")).toBe(true);
    expect(machine.state).toBe("playing");
  });
});
