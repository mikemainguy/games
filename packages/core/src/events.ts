export type Handler<T> = (payload: T) => void;

export interface EventBus<M extends object> {
  /** Subscribes to `type`. Returns a function that unsubscribes. */
  on<K extends keyof M>(type: K, handler: Handler<M[K]>): () => void;
  /** Calls every handler for `type` synchronously, in subscription order. */
  emit<K extends keyof M>(type: K, payload: M[K]): void;
}

/**
 * Typed, synchronous event bus. Describe events as an interface:
 * `createEventBus<{ scored: { points: number }; gameOver: undefined }>()`.
 * Handlers added or removed during an emit take effect from the next emit.
 */
export function createEventBus<M extends object>(): EventBus<M> {
  const handlers = new Map<keyof M, Handler<never>[]>();

  return {
    on(type, handler) {
      const list = handlers.get(type) ?? [];
      list.push(handler as Handler<never>);
      handlers.set(type, list);
      return () => {
        const current = handlers.get(type);
        const index = current?.indexOf(handler as Handler<never>) ?? -1;
        if (current && index >= 0) current.splice(index, 1);
      };
    },
    emit(type, payload) {
      const list = handlers.get(type);
      if (!list) return;
      for (const handler of [...list]) (handler as Handler<typeof payload>)(payload);
    },
  };
}
