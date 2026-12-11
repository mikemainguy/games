/** For each state, which events lead to which next state. Events not listed are ignored in that state. */
export type Transitions<S extends string, E extends string> = Record<S, Partial<Record<E, S>>>;

export interface Transition<S extends string, E extends string> {
  from: S;
  to: S;
  event: E;
}

export interface StateMachineOptions<S extends string, E extends string> {
  initial: S;
  transitions: Transitions<S, E>;
  /** Called after every state change. */
  onTransition?: (transition: Transition<S, E>) => void;
}

export interface StateMachine<S extends string, E extends string> {
  readonly state: S;
  /** Whether `event` causes a transition from the current state. */
  can(event: E): boolean;
  /** Applies `event`. Returns false, and changes nothing, if the current state has no transition for it. */
  send(event: E): boolean;
}

/** Small finite state machine for game phases, e.g. menu → playing → over. */
export function createStateMachine<S extends string, E extends string>(
  options: StateMachineOptions<S, E>,
): StateMachine<S, E> {
  const { transitions, onTransition } = options;
  let state = options.initial;

  const target = (event: E): S | undefined => transitions[state][event];

  return {
    get state() {
      return state;
    },
    can: (event) => target(event) !== undefined,
    send(event) {
      const to = target(event);
      if (to === undefined) return false;
      const from = state;
      state = to;
      onTransition?.({ from, to, event });
      return true;
    },
  };
}
